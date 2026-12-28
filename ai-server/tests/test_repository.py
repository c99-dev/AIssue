from pathlib import Path

import pytest

from app.core.exceptions import ValidationError
from app.core.repository import RepositoryRef


@pytest.mark.parametrize(
    "value",
    [
        "https://github.com/pallets/flask",
        "https://github.com/pallets/flask/",
        "https://github.com/pallets/flask.git",
        "pallets/flask",
    ],
)
def test_같은_저장소를_가리키는_주소는_모두_같다(value):
    assert RepositoryRef.parse(value) == RepositoryRef("pallets", "flask")


def test_소유자가_다르면_저장_위치도_다르다():
    root = Path("indexes")
    first = RepositoryRef.parse("https://github.com/facebook/react")
    second = RepositoryRef.parse("https://github.com/someone/react")

    assert first.key != second.key
    assert first.path_in(root) != second.path_in(root)


def test_대소문자만_다르면_같은_저장소다():
    assert RepositoryRef("Pallets", "Flask").key == "pallets/flask"


@pytest.mark.parametrize(
    "value",
    [
        None,
        "",
        "https://github.com/foo/..",
        "https://github.com/foo/.",
        "https://github.com/../etc",
        "https://github.com/foo/.git",
        "https://github.com/foo/bar/baz",
        "https://github.com/--upload-pack=x/bar",
        "https://github.com.evil.test/foo/bar",
        "https://gitlab.com/foo/bar",
        "http://github.com/foo/bar",
        "https://user@github.com/foo/bar",
        "https://github.com/foo/bar?x=1",
        "https://github.com/foo/bar\n--option",
        "file:///etc/passwd",
    ],
)
def test_GitHub_저장소가_아닌_주소는_거부한다(value):
    with pytest.raises(ValidationError):
        RepositoryRef.parse(value)


def test_파일_주소는_실제_폴더_이름을_지우지_않는다():
    url = RepositoryRef("a", "b").file_url("c0ffee", "release/main file.py", 3, 9)

    assert url == "https://github.com/a/b/blob/c0ffee/release/main%20file.py#L3-L9"
