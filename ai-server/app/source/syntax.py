"""언어별 문법"""

import ast
import builtins
import re
import warnings
from collections.abc import Callable
from functools import cache
from pathlib import PurePosixPath

import tree_sitter_c
import tree_sitter_c_sharp
import tree_sitter_cpp
import tree_sitter_go
import tree_sitter_java
import tree_sitter_javascript
import tree_sitter_kotlin
import tree_sitter_php
import tree_sitter_python
import tree_sitter_ruby
import tree_sitter_rust
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser, Tree

# 읽을 소스 파일의 확장자. None은 문법 없이 다룬다.
GRAMMARS: dict[str, Callable[[], object] | None] = {
    ".py": tree_sitter_python.language,
    ".js": tree_sitter_javascript.language,
    ".jsx": tree_sitter_javascript.language,
    ".mjs": tree_sitter_javascript.language,
    ".cjs": tree_sitter_javascript.language,
    ".ts": tree_sitter_typescript.language_typescript,
    ".tsx": tree_sitter_typescript.language_tsx,
    ".java": tree_sitter_java.language,
    ".kt": tree_sitter_kotlin.language,
    ".kts": tree_sitter_kotlin.language,
    ".c": tree_sitter_c.language,
    # C와 C++이 함께 쓰는 확장자다. C++ 문법은 C 헤더도 대부분 읽는다.
    ".h": tree_sitter_cpp.language,
    ".cc": tree_sitter_cpp.language,
    ".cpp": tree_sitter_cpp.language,
    ".cxx": tree_sitter_cpp.language,
    ".hpp": tree_sitter_cpp.language,
    ".cs": tree_sitter_c_sharp.language,
    ".go": tree_sitter_go.language,
    ".rb": tree_sitter_ruby.language,
    ".php": tree_sitter_php.language_php,
    ".rs": tree_sitter_rust.language,
    ".swift": None,
    ".scala": None,
    ".sol": None,
    ".vue": None,
    ".svelte": None,
    ".html": None,
    ".css": None,
    ".scss": None,
    ".sql": None,
    ".sh": None,
}


def parse(path: str, source: bytes) -> Tree | None:
    """문법이 없는 파일이면 None이다."""
    grammar = GRAMMARS.get(PurePosixPath(path).suffix.lower())
    return Parser(_language(grammar)).parse(source) if grammar else None


@cache
def _language(grammar: Callable[[], object]) -> Language:
    return Language(grammar())


_NAME = re.compile(r"^(identifier|constant|(type|package|namespace)_identifier)$")
# 값의 속성이나 인자의 이름처럼 파일 안에 정의가 없어도 되는 자리
_MEMBER_FIELDS = {"attribute", "field", "property"}


def find_names(path: str, text: str) -> set[str]:
    """코드에 쓴 변수, 함수, 모듈의 이름. 주석과 글자, 속성의 이름은 뺀다."""
    tree = parse(path, text.encode("utf-8"))
    names = set()
    pending = [tree.root_node] if tree else []
    while pending:
        node = pending.pop()
        if _NAME.match(node.type):
            names.add(node.text.decode("utf-8", errors="replace"))
        pending += [
            child
            for index, child in enumerate(node.children)
            if not _is_member(node, index)
        ]
    return names


def find_missing_imports(path: str, before: str, after: str) -> list[str]:
    """고친 코드가 새로 쓰면서 정의하거나 import하지 않은 이름.

    Python과 Go만 확인한다. 다른 언어는 정의 없이 쓰는 이름(JavaScript의 Math, Java의
    같은 패키지 클래스)이 많아 구분할 수 없다.
    """
    find = {".py": _undefined_in_python, ".go": _undefined_in_go}.get(
        PurePosixPath(path).suffix.lower()
    )
    return sorted(find(after) - find(before)) if find else []


def _undefined_in_python(text: str) -> set[str]:
    """범위는 따지지 않는다. 파일 어디에서든 정의했으면 있는 이름으로 본다."""
    try:
        with warnings.catch_warnings(action="ignore"):
            nodes = list(ast.walk(ast.parse(text)))
    except (SyntaxError, ValueError, RecursionError, MemoryError):
        return set()
    used, defined = set(), {*dir(builtins), "__file__", "__path__", "__class__"}
    for node in nodes:
        if isinstance(node, ast.alias):
            if node.name == "*":
                return set()
            defined.add(node.asname or node.name.partition(".")[0])
        elif isinstance(node, ast.Name):
            (used if isinstance(node.ctx, ast.Load) else defined).add(node.id)
        elif isinstance(node, ast.arg):
            defined.add(node.arg)
        else:
            # 함수, 클래스, except, match, 타입 변수가 정한 이름
            defined.update({getattr(node, "name", None), getattr(node, "rest", None)})
    return used - defined


def _undefined_in_go(text: str) -> set[str]:
    """`패키지.공개이름`으로만 쓰인 이름. 변수라면 정의한 곳이 점 없이 나온다."""
    text = re.sub(r"(?<!:)//.*", "", text)
    return {
        name
        for name in set(re.findall(r"(?<![\w.\"/])([a-z]\w*)\.[A-Z]", text))
        if not re.search(rf"(?<![\w.]){name}(?![\w.])|[\"/]{name}\b", text)
    }


def _is_member(node: Node, index: int) -> bool:
    field = node.field_name_for_child(index)
    return field in _MEMBER_FIELDS or (
        field == "name" and node.type == "keyword_argument"
    )


def find_error_line(path: str, text: str) -> int | None:
    """문법 오류가 처음 나오는 줄. 오류가 없거나 확인할 수 없는 파일이면 None이다."""
    if path.lower().endswith(".py"):
        return _find_python_error(text)
    tree = parse(path, text.encode("utf-8"))
    if tree is None or not tree.root_node.has_error:
        return None
    node = tree.root_node
    while inner := next((child for child in node.children if child.has_error), None):
        node = inner
    return node.start_point.row + 1


def _find_python_error(text: str) -> int | None:
    """tree-sitter는 들여쓰기가 틀려도 넘어가 Python은 표준 해석기로 확인한다."""
    try:
        with warnings.catch_warnings(action="ignore"):
            ast.parse(text)
    except SyntaxError as error:
        return error.lineno or 1
    except (ValueError, RecursionError, MemoryError):
        return 1
    return None
