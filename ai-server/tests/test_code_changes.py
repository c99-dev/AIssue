import shutil
import subprocess

import pytest

from app.core.repository import RepositoryRef
from app.generation.code_changes import MAX_CHANGES, ChangeError, apply_changes
from app.source.code_snapshot import CodeSnapshot

CODE = {
    "src/app.py": "import os\n\n\ndef add(a, b):\n    return a - b\n\n\ndef sub(a, b):\n    return a - b\n",
    "src/end.js": "const a = 1;\nmodule.exports = a;",
    "src/old.py": "print 'python 2'\nvalue = 1\n",
    "style.css": "a { color: red; }\n",
}


@pytest.fixture
def snapshot():
    return CodeSnapshot(
        RepositoryRef("a", "b"), "c" * 40, CODE, {"README.md": "# 제목\n"}, []
    )


def change(path, old, new):
    return {"path": path, "old_code": old, "new_code": new}


FIX_ADD = change(
    "src/app.py",
    "def add(a, b):\n    return a - b",
    "def add(a, b):\n    return a + b",
)


def test_원본에_적용해_diff를_만든다(snapshot):
    [result] = apply_changes(snapshot, [FIX_ADD])

    assert result.is_syntax_checked
    assert result.diff.startswith(
        "--- a/src/app.py\n+++ b/src/app.py\n@@ -2,7 +2,7 @@\n"
    )
    assert "-    return a - b\n+    return a + b\n" in result.diff


def test_만든_diff는_git으로_적용된다(snapshot, tmp_path):
    if not shutil.which("git"):
        pytest.skip("git이 없다")
    changes = [
        FIX_ADD,
        change("src/app.py", "import os\n", "import os\nimport sys\n"),
        change("src/end.js", "module.exports = a;", "module.exports = { a };"),
        change("tests/test_app.py", "", "def test_add():\n    assert True"),
        change("README.md", "# 제목", "# 새 제목"),
    ]
    for path, text in {**CODE, **snapshot.documents}.items():
        target = tmp_path / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(text.encode())

    results = apply_changes(snapshot, changes)
    subprocess.run(
        ["git", "-c", "core.autocrlf=false", "apply", "-"],
        cwd=tmp_path,
        input="".join(item.diff for item in results).encode(),
        check=True,
    )

    app = (tmp_path / "src/app.py").read_text(encoding="utf-8")
    assert "import sys" in app and "return a + b" in app
    assert (tmp_path / "src/end.js").read_bytes().endswith(b"{ a };")
    assert (tmp_path / "tests/test_app.py").read_bytes().endswith(b"True\n")
    assert len(results) == 4


@pytest.mark.parametrize(
    ("changes", "reason"),
    [
        ("수정", "배열"),
        ([FIX_ADD] * (MAX_CHANGES + 1), "까지"),
        ([{"path": "src/app.py"}], "필요합니다"),
        ([change("src/none.py", "x = 1", "x = 2")], "파일이 없습니다"),
        ([change("../../etc/passwd", "", "x")], "경로가 올바르지"),
        ([change("/etc/passwd", "", "x")], "경로가 올바르지"),
        ([change("src/app.py", "", "x = 1")], "이미 있는 파일"),
        ([change("src/app.py", "    return a - b", "    return 1")], "2곳"),
        ([change("src/app.py", "import os", "import os")], "원래 코드와 같습니다"),
        ([change("src/app.py", "def add(a, b):", "def add(a, b:")], "문법 오류"),
        ([change("src/end.js", "const a = 1;", "const a = (1;")], "문법 오류"),
    ],
)
def test_적용할_수_없으면_고칠_수_있게_이유를_알린다(snapshot, changes, reason):
    with pytest.raises(ChangeError, match=reason):
        apply_changes(snapshot, changes)


def test_들여쓰기가_틀린_파이썬도_문법_오류로_본다(snapshot):
    broken = change("src/app.py", FIX_ADD["old_code"], "def add(a, b):\nreturn a + b")

    with pytest.raises(ChangeError, match="문법 오류"):
        apply_changes(snapshot, [broken])


def test_코드가_조금_다르면_비슷한_부분을_보여_준다(snapshot):
    with pytest.raises(ChangeError) as error:
        apply_changes(
            snapshot, [change("src/app.py", "def add(a,b):\n    return a - b", "")]
        )

    assert "def add(a, b):" in str(error.value)


def test_문법을_확인할_수_없는_파일은_그렇게_표시한다(snapshot):
    results = apply_changes(
        snapshot,
        [
            change("src/old.py", "value = 1", "value = 2"),
            change("style.css", "red", "blue"),
        ],
    )

    assert [item.is_syntax_checked for item in results] == [False, False]
