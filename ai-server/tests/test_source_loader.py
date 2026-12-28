from dataclasses import replace

import pytest

from app.core.exceptions import NoSourceFilesError, RepositoryTooLargeError
from app.indexing.source_loader import SourceLoader
from app.search.code_chunk import is_supporting


def write(root, path, text="value = 1\n"):
    target = root / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")
    return target


def test_주_언어가_아닌_소스와_파생_확장자도_읽는다(config, tmp_path):
    for path in ("a.ts", "b.tsx", "c.jsx", "d.h", "e.py"):
        write(tmp_path, path)

    chunks = SourceLoader(config).load_chunks(tmp_path)

    assert {chunk.path for chunk in chunks} == {"a.ts", "b.tsx", "c.jsx", "d.h", "e.py"}


def test_의존성과_빌드_결과는_읽지_않는다(config, tmp_path):
    write(tmp_path, "src/app.js")
    for path in ("node_modules/x/index.js", "dist/app.js", "src/jquery.min.js"):
        write(tmp_path, path)

    chunks = SourceLoader(config).load_chunks(tmp_path)

    assert {chunk.path for chunk in chunks} == {"src/app.js"}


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

    assert {chunk.path for chunk in loader.load_chunks(root)} == {"app.py"}
    assert loader.load_documents(root) == {}


def test_조각의_줄_번호는_원본과_맞는다(config):
    lines = [f"def function_{i}():\n    return {i}\n" for i in range(300)]
    text = "\n".join(lines)
    source_lines = text.split("\n")

    chunks = SourceLoader(config).split("big.py", text)

    assert len(chunks) > 1
    for chunk in chunks:
        original = "\n".join(source_lines[chunk.start_line - 1 : chunk.end_line])
        assert chunk.content in original


def test_조각_첫_줄의_들여쓰기를_지킨다(config):
    body = "\n\n".join(f"        self.value_{i} = {i}" for i in range(400))
    text = f"class Big:\n    def __init__(self):\n{body}\n"

    chunks = SourceLoader(config).split("big.py", text)

    assert len(chunks) > 1
    assert all(chunk.content.startswith("        self.") for chunk in chunks[1:])


def test_코드가_없으면_원인을_구분해_알린다(config, tmp_path):
    write(tmp_path, "notes.txt")

    with pytest.raises(NoSourceFilesError):
        SourceLoader(config).load_chunks(tmp_path)


def test_조각이_너무_많으면_중단한다(config, tmp_path):
    for number in range(5):
        write(tmp_path, f"m{number}.py")

    with pytest.raises(RepositoryTooLargeError):
        SourceLoader(replace(config, max_chunks=3)).load_chunks(tmp_path)


def test_요청한_크기_제한은_테스트와_예제를_빼고_잰다(config, tmp_path):
    line = "value = 1\n"
    big = line * (200 * 1024 // len(line))
    for number in range(6):
        write(tmp_path, f"tests/test_{number}.py", big)
    write(tmp_path, "src/app.py")
    loader = SourceLoader(config)
    assert loader.load_chunks(tmp_path, max_source_mb=1)

    for number in range(6):
        write(tmp_path, f"src/m{number}.py", big)
    assert loader.load_chunks(tmp_path)
    with pytest.raises(RepositoryTooLargeError):
        loader.load_chunks(tmp_path, max_source_mb=1)


def test_테스트와_예제를_경로로_구분한다():
    for path in ("tests/a.py", "pkg/test_a.py", "a_test.go", "a.spec.ts", "docs/x.js"):
        assert is_supporting(path), path
    for path in ("src/click/testing.py", "src/main/java/com/example/App.java"):
        assert not is_supporting(path), path


def test_질의응답용_문서를_찾는다(config, tmp_path):
    write(tmp_path, "readme.rst", "소개")
    write(tmp_path, ".github/CONTRIBUTING.md", "기여 방법")
    write(tmp_path, "LICENSE", "MIT")

    documents = SourceLoader(config).load_documents(tmp_path)

    assert {kind: item["path"] for kind, item in documents.items()} == {
        "README": "readme.rst",
        "CONTRIBUTING": ".github/CONTRIBUTING.md",
        "LICENSE": "LICENSE",
    }


def test_번역된_README보다_원본을_먼저_고른다(config, tmp_path):
    write(tmp_path, "README.de.md", "Deutsch")
    write(tmp_path, "README.md", "English")

    documents = SourceLoader(config).load_documents(tmp_path)

    assert documents["README"]["path"] == "README.md"
