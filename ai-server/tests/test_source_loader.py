from dataclasses import replace

import pytest

from app.core.exceptions import NoSourceFilesError, RepositoryTooLargeError
from app.source.code_chunk import is_supporting
from app.source.source_loader import SourceLoader


def write(root, path, text="value = 1\n"):
    target = root / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")
    return target


def test_주_언어가_아닌_소스와_파생_확장자도_읽는다(config, tmp_path):
    for path in ("a.ts", "b.tsx", "c.jsx", "d.h", "e.py"):
        write(tmp_path, path)

    assert set(SourceLoader(config).load_code(tmp_path)) == {
        "a.ts",
        "b.tsx",
        "c.jsx",
        "d.h",
        "e.py",
    }


def test_의존성과_빌드_결과는_읽지_않는다(config, tmp_path):
    write(tmp_path, "src/app.js")
    for path in ("node_modules/x/index.js", "dist/app.js", "src/jquery.min.js"):
        write(tmp_path, path)

    assert set(SourceLoader(config).load_code(tmp_path)) == {"src/app.js"}


def test_저장소_밖을_가리키는_링크는_읽지_않는다(config, tmp_path):
    secret = write(tmp_path, "server/.env", "SECRET=1")
    root = tmp_path / "repo"
    write(root, "app.py")
    try:
        (root / "leak.py").symlink_to(secret)
        (root / "README.md").symlink_to(secret)
        (root / "docs").symlink_to(secret.parent, target_is_directory=True)
    except OSError:
        pytest.skip("이 환경에서는 심볼릭 링크를 만들 수 없다")

    loader = SourceLoader(config)

    assert set(loader.load_code(root)) == {"app.py"}
    assert loader.load_documents(root) == {}


def test_코드가_없으면_원인을_구분해_알린다(config, tmp_path):
    write(tmp_path, "notes.txt")
    write(tmp_path, "empty/__init__.py", "")

    with pytest.raises(NoSourceFilesError):
        SourceLoader(config).load_code(tmp_path)


def test_코드가_너무_많으면_중단한다(config, tmp_path):
    for number in range(6):
        write(tmp_path, f"m{number}.py", "value = 1\n" * 20_000)

    with pytest.raises(RepositoryTooLargeError):
        SourceLoader(replace(config, max_source_mb=1)).load_code(tmp_path)


def test_테스트와_예제를_경로로_구분한다():
    for path in ("tests/a.py", "pkg/test_a.py", "a_test.go", "a.spec.ts", "docs/x.js"):
        assert is_supporting(path), path
    for path in ("src/click/testing.py", "src/main/java/com/example/App.java"):
        assert not is_supporting(path), path


def test_소개와_기여_방법과_라이선스를_찾는다(config, tmp_path):
    write(tmp_path, "readme.rst", "소개")
    write(tmp_path, ".github/CONTRIBUTING.md", "기여 방법")
    write(tmp_path, "docs/contributing.md", "다른 문서")
    write(tmp_path, "LICENSE", "MIT")

    assert SourceLoader(config).load_documents(tmp_path) == {
        "readme.rst": "소개",
        ".github/CONTRIBUTING.md": "기여 방법",
        "LICENSE": "MIT",
    }


def test_번역된_README보다_원본을_먼저_고른다(config, tmp_path):
    write(tmp_path, "README.de.md", "Deutsch")
    write(tmp_path, "README.md", "English")

    assert SourceLoader(config).load_documents(tmp_path) == {"README.md": "English"}
