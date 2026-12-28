import os
from dataclasses import replace

import pytest

from app.core.exceptions import CloneError
from app.core.repository import RepositoryRef
from app.source.snapshot_store import SnapshotStore
from app.source.source_loader import SourceLoader

FLASK = RepositoryRef("pallets", "flask")


@pytest.fixture
def store(config, git):
    return SnapshotStore(config, git, SourceLoader(config))


def test_같은_커밋은_한_번만_내려받는다(config, git, store):
    assert not store.has(FLASK, "a" * 40)
    first = store.open(FLASK, "a" * 40)
    assert store.has(FLASK, "a" * 40)
    assert store.open(RepositoryRef("Pallets", "Flask"), "a" * 40) is first

    # 서버를 다시 시작해도 파일에서 읽는다.
    restarted = SnapshotStore(config, git, SourceLoader(config))
    again = restarted.open(FLASK, "a" * 40)
    assert git.downloads == 1
    assert (again.code, again.documents) == (first.code, first.documents)
    assert again.chunks == first.chunks


def test_커밋이_다르면_따로_저장한다(git, store, source):
    old = store.open(FLASK, "a" * 40)
    (source / "src/billing.py").write_text("def refund(): ...\n", encoding="utf-8")
    new = store.open(FLASK, "b" * 40)

    assert "create_invoice" in old.text_of("src/billing.py")
    assert "refund" in new.text_of("src/billing.py")


def test_긴_줄이_있어도_파일에서_읽은_조각이_같다(config, git, store, source):
    (source / "src/data.js").write_text(f"var data = '{'x' * 5000}';", encoding="utf-8")
    first = store.open(FLASK, "a" * 40)
    again = SnapshotStore(config, git, SourceLoader(config)).open(FLASK, "a" * 40)

    assert again.chunks == first.chunks
    assert len(again.text_of("src/data.js")) > 5000


def test_파일이_깨졌으면_다시_내려받는다(config, git, store):
    store.open(FLASK, "a" * 40)
    [path] = (config.data_dir / "snapshots").rglob("*.json.gz")
    path.write_bytes(b"broken")

    SnapshotStore(config, git, SourceLoader(config)).open(FLASK, "a" * 40)
    assert git.downloads == 2


def test_오래_쓰지_않은_파일부터_지운다(config, git):
    config = replace(config, snapshot_file_limit=2)
    store = SnapshotStore(config, git, SourceLoader(config))
    for number, commit in enumerate("abc"):
        store.open(FLASK, commit * 40)
        path = store._path(FLASK, commit * 40)
        os.utime(path, (number, number))

    kept = {path.name for path in (config.data_dir / "snapshots").rglob("*.json.gz")}
    assert kept == {f"pallets__flask__{commit * 40}.json.gz" for commit in "bc"}


def test_내려받지_못하면_원인을_그대로_알리고_파일을_남기지_않는다(config, git, store):
    def fail(*arguments):
        raise CloneError("실패")

    git.checkout = fail
    with pytest.raises(CloneError):
        store.open(FLASK, "a" * 40)
    assert not list((config.data_dir / "snapshots").rglob("*.*"))
