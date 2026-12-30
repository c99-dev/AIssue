"""언어별 문법"""

import ast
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
