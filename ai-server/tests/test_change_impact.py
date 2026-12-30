import pytest

from app.core.repository import RepositoryRef
from app.generation import change_impact
from app.generation.change_impact import NEARBY_LINES, find_impact
from app.generation.code_changes import apply_changes
from app.search.code_search import CodeSearch
from app.source.code_snapshot import CodeSnapshot
from app.source.code_splitter import CodeSplitter
from app.source.syntax import find_missing_imports, find_names

CODE = {
    "src/metadata.py": (
        "class Metadata:\n"
        "    def __init__(self):\n"
        "        self.data = {}\n"
        "\n"
        "    def __len__(self):\n"
        "        return len(self.data)\n"
        "\n"
        "\n"
        "def save(meta):\n"
        "    if meta:\n"
        "        return meta.data\n"
    ),
    "src/image.py": "from metadata import Metadata\n\nmeta = Metadata()\nMetadataView = 1\n",
    "src/auth.go": (
        'package auth\n\nfunc check(user string) {\n\tassert(user != "")\n}\n'
    ),
    "tests/test_metadata.py": "def test_len():\n    assert len(Metadata()) == 0\n",
    "tests/test_other.py": "def test_other():\n    assert add(1, 2) == 3\n",
}


@pytest.fixture
def impact_of(config):
    splitter = CodeSplitter(2000)
    chunks = [chunk for file in CODE.items() for chunk in splitter.split(*file)]
    snapshot = CodeSnapshot(RepositoryRef("a", "b"), "c" * 40, CODE, {}, chunks)
    search = CodeSearch(config, embedder=None)

    def find(path, old, new):
        change = {"path": path, "old_code": old, "new_code": new}
        return find_impact(snapshot, search, "제목", apply_changes(snapshot, [change]))

    return find


def _spans(impact):
    return [(item.path, item.start_line, item.end_line) for item in impact.regions]


def test_고친_함수를_쓰는_곳을_찾는다(impact_of):
    impact = impact_of("src/metadata.py", "    if meta:", "    if meta is not None:")

    assert impact.names == ["save"]
    assert impact.uses == ["src/metadata.py:9: def save(meta):"]
    assert impact.new_names == []
    assert _spans(impact) == [("src/metadata.py", 9, 11)]


def test_새로_더한_메서드는_감싼_클래스를_고친_것으로_본다(impact_of):
    impact = impact_of(
        "src/metadata.py",
        "    def __len__(self):",
        "    def __bool__(self):\n        return True\n\n    def __len__(self):",
    )

    assert impact.names == ["Metadata"]
    # 이름의 일부만 같은 것과 테스트에서 쓴 것은 뺀다.
    assert impact.uses == [
        "src/metadata.py:1: class Metadata:",
        "src/image.py:1: from metadata import Metadata",
        "src/image.py:3: meta = Metadata()",
    ]
    assert impact.tests[0].path == "tests/test_metadata.py"
    # 원래 참과 거짓을 정하던 __len__이 함께 보인다.
    assert _spans(impact) == [("src/metadata.py", 1, 6)]


def test_고친_함수_전체를_고치기_전과_뒤가_보이는_diff로_만든다(impact_of):
    impact = impact_of("src/metadata.py", "    if meta:", "    if meta is not None:")

    assert impact.regions[0].diff == (
        "9\tdef save(meta):\n"
        "-10\t    if meta:\n"
        "+\t    if meta is not None:\n"
        "11\t        return meta.data"
    )


def test_고친_줄과_비슷한_다른_코드를_찾는다(impact_of):
    impact = impact_of("src/metadata.py", "    if meta:", "    if meta is not None:")

    # 고친 곳과 겹치는 코드는 이미 보여 주므로 뺀다.
    assert [chunk.path for chunk in impact.similar] == ["src/image.py"]


def test_파일에_처음_나온_이름을_알려_빠뜨린_import를_찾게_한다(impact_of):
    impact = impact_of(
        "src/auth.go",
        '\tassert(user != "")',
        '\tassert(user != "")\n\tassert(!strings.Contains(user, ":"))',
    )

    assert impact.new_names == ["strings"]


def test_새_파일도_살펴본다(impact_of):
    impact = impact_of("src/new.py", "", "import os\n\n\ndef run():\n    os.abort()\n")

    assert (impact.names, impact.uses) == ([], [])
    assert impact.regions[0].diff.startswith("+\timport os\n+\t\n")
    assert impact.new_names == ["os", "run"]


def test_고친_줄의_둘레를_겹치지_않게_고른다(config):
    lines = [f"value_{number} = {number}" for number in range(1, 301)]
    snapshot = CodeSnapshot(
        RepositoryRef("a", "b"), "c" * 40, {"a.py": "\n".join(lines)}, {}, []
    )
    changes = [
        {"path": "a.py", "old_code": f"{lines[row]}\n", "new_code": "x = 1\n"}
        for row in (9, 29, 199)
    ]

    impact = find_impact(
        snapshot, CodeSearch(config, None), "제목", apply_changes(snapshot, changes)
    )

    assert _spans(impact) == [
        ("a.py", 1, 30 + NEARBY_LINES),
        ("a.py", 200 - NEARBY_LINES, 200 + NEARBY_LINES),
    ]


def test_클래스가_길면_고친_메서드만_고른다(impact_of, monkeypatch):
    edit = ("src/metadata.py", "        self.data = {}", "        self.data = None")
    assert _spans(impact_of(*edit)) == [("src/metadata.py", 1, 6)]

    monkeypatch.setattr(change_impact, "MAX_REGION_LINES", 3)
    assert _spans(impact_of(*edit)) == [("src/metadata.py", 2, 3)]


def test_새_코드가_부르는_함수의_정의를_찾는다(impact_of):
    impact = impact_of("src/image.py", "MetadataView = 1", "MetadataView = save(meta)")
    assert [chunk.path for chunk in impact.definitions] == ["src/metadata.py"]

    # 고친 클래스에 든 것은 이미 보여 주므로 뺀다.
    impact = impact_of("src/metadata.py", "self.data = {}", "self.data = Metadata")
    assert impact.definitions == []


@pytest.mark.parametrize(
    ("line", "name"),
    [
        ("    async def run(self):", "run"),
        ("func (c *Context) Bind(obj any) error {", "Bind"),
        ("export default class Axios {", "Axios"),
        ("pub fn parse(input: &str) {", "parse"),
        ("PALETTE: Palette = Palette(", "PALETTE"),
        ("    value = 1", None),
        ("if a == b:", None),
        ("return function_name", None),
    ],
)
def test_이름을_정의한_줄을_알아본다(line, name):
    match = change_impact._DEFINED_NAME.search(line)
    assert (match and (match[1] or match[2])) == name


@pytest.mark.parametrize(
    ("path", "code", "names"),
    [
        ("a.py", "x = os.path.join(a, sep='b')  # note\n", {"x", "os", "a"}),
        ("a.go", 'package a\n\nvar b strings.Builder // "c"\n', {"a", "b", "strings"}),
        ("a.js", "const a = b.c('d', { e: f });\n", {"a", "b", "f"}),
        ("a.css", "a { color: red; }", set()),
    ],
)
def test_이름만_고르고_속성과_글자와_주석은_뺀다(path, code, names):
    assert find_names(path, code) - {"Builder"} == names


@pytest.mark.parametrize(
    ("path", "after", "missing"),
    [
        ("a.py", "x = os.path.sep\n", ["os"]),
        ("a.py", "import os\n\nx = os.path.sep\n", []),
        ("a.py", "def f(node):\n    return node.name\n", []),
        ("a.py", "x = str.join\n", []),
        ("a.py", "from os import *\n\nx = path.sep\n", []),
        ("a.py", "import os.path as p\n\nx = p.sep\n", []),
        ("a.py", "try:\n    x = 1\nexcept OSError as e:\n    e.errno\n", []),
        ("a.go", 'package a\n\nvar x = strings.ToLower("A")\n', ["strings"]),
        ("a.go", 'package a\n\nimport "strings"\n\nvar x = strings.Title\n', []),
        ("a.go", 'package a\n\nimport "gopkg.in/yaml.v3"\n\nvar x = yaml.Node\n', []),
        ("a.go", "package a\n\nfunc f(c *Context) { c.JSON(1) }\n", []),
        ("a.js", "const x = Math.max(1, 2);\n", []),
    ],
)
def test_import하지_않고_쓴_모듈을_찾는다(path, after, missing):
    assert find_missing_imports(path, "", after) == missing
    # 원래 있던 코드는 문제로 보지 않는다.
    assert find_missing_imports(path, after, after) == []
