import pytest

from app.core.exceptions import ValidationError
from app.core.repository import RepositoryRef


def test_소유자가_다르면_다른_저장소다():
    assert (
        RepositoryRef("facebook", "react").key != RepositoryRef("someone", "react").key
    )


def test_대소문자만_다르면_같은_저장소다():
    assert RepositoryRef("Pallets", "Flask").key == "pallets/flask"


@pytest.mark.parametrize(
    ("owner", "name"),
    [
        ("foo", ".."),
        ("foo", "."),
        ("foo", ""),
        ("..", "etc"),
        ("--upload-pack=x", "bar"),
        ("foo", "bar/baz"),
        ("foo", "bar?x=1"),
        ("foo", "bar\n--option"),
        ("user@evil.test", "bar"),
    ],
)
def test_GitHub_저장소가_아닌_이름은_거부한다(owner, name):
    with pytest.raises(ValidationError):
        RepositoryRef(owner, name)


def test_파일_주소는_실제_폴더_이름을_지우지_않는다():
    url = RepositoryRef("a", "b").file_url("c0ffee", "release/main file.py", 3, 9)

    assert url == "https://github.com/a/b/blob/c0ffee/release/main%20file.py#L3-L9"
