import sqlite3
from dataclasses import replace

import pytest

from app.container import build_services
from app.core.exceptions import (
    CloneError,
    EmbeddingError,
    RepositoryNotFoundError,
    RepositoryTooLargeError,
)
from app.core.repository import RepositoryRef
from app.core.security import TOKEN_HEADER
from app.services.github_service import GitService
from app.services.status_service import JobStore
from tests.conftest import TOKEN, ImmediateExecutor

REPOSITORY = RepositoryRef("pallets", "flask")


def test_분석이_끝나면_상태를_남기고_요청한_사용자를_알린다(services, callbacks):
    services.indexing.request(REPOSITORY, user_id=7)

    job = services.jobs.get(REPOSITORY)
    assert (job.status, job.progress, job.commit_sha) == ("completed", 100, "a" * 40)
    assert callbacks[0]["headers"][TOKEN_HEADER] == TOKEN
    assert callbacks[0]["json"]["repo_name"] == "pallets/flask"
    assert callbacks[0]["json"]["user_ids"] == [7]


@pytest.mark.parametrize(
    "error",
    [
        RepositoryTooLargeError("너무 큼"),
        RepositoryNotFoundError("없음"),
        CloneError("시간 초과"),
    ],
)
def test_실패_원인을_다른_코드로_덮지_않는다(services, github, callbacks, error):
    github.error = error
    services.indexing.request(REPOSITORY)

    job = services.jobs.get(REPOSITORY)
    assert (job.status, job.error_code) == ("failed", error.error_code)
    assert callbacks[0]["json"]["error_code"] == error.error_code


def test_임베딩_실패도_원인을_남긴다(services, gemini):
    gemini.embedding_error = EmbeddingError("한도 초과")
    services.indexing.request(REPOSITORY)

    assert services.jobs.get(REPOSITORY).error_code == "EMBEDDING_FAILED"


def test_예상하지_못한_오류의_내용은_밖으로_내보내지_않는다(services, github):
    github.error = RuntimeError("/home/secret/path")
    services.indexing.request(REPOSITORY)

    job = services.jobs.get(REPOSITORY)
    assert job.error_code == "INDEXING_FAILED"
    assert "secret" not in job.error_message


def test_실패한_저장소를_다시_분석할_수_있다(services, github):
    github.error = CloneError("시간 초과")
    services.indexing.request(REPOSITORY)
    github.error = None
    _, created = services.indexing.request(REPOSITORY)

    job = services.jobs.get(REPOSITORY)
    assert created
    assert (job.status, job.error_code) == ("completed", None)


def test_이름이_같아도_소유자가_다르면_따로_분석한다(services, git, source):
    first, second = RepositoryRef("facebook", "react"), RepositoryRef("other", "react")
    services.indexing.request(first)
    (source / "only_in_second.py").write_text("x = 1\n", encoding="utf-8")
    services.indexing.request(second)

    paths = [
        {chunk.path for chunk in services.indexes.load(repository).chunks}
        for repository in (first, second)
    ]
    assert git.clones == 2
    assert paths[1] - paths[0] == {"only_in_second.py"}


def test_새_커밋이_없으면_다시_내려받지_않는다(services, git, gemini):
    services.indexing.request(REPOSITORY)
    embedded = len(gemini.embedded)
    services.indexing.request(REPOSITORY)

    assert git.clones == 1
    assert len(gemini.embedded) == embedded


def test_새_커밋에서_바뀐_파일만_다시_임베딩한다(services, git, gemini, source):
    services.indexing.request(REPOSITORY)
    gemini.embedded.clear()
    git.commit = "b" * 40
    (source / "src/billing.py").write_text("def refund(): ...\n", encoding="utf-8")
    services.indexing.request(REPOSITORY)

    index = services.indexes.load(REPOSITORY)
    assert index.commit == "b" * 40
    assert [text.split(" | ")[0] for text in gemini.embedded] == [
        "title: src/billing.py"
    ]


def test_진행_중에_다시_요청하면_작업을_늘리지_않고_사용자만_더한다(config):
    jobs = JobStore(config.data_dir / "jobs.db")
    jobs.request(REPOSITORY, 1)
    job, created = jobs.request(REPOSITORY, 2)
    jobs.request(REPOSITORY, 2)

    assert not created
    assert jobs.get(REPOSITORY).user_ids == [1, 2]
    assert job.status == "queued"
    jobs.close()


def restart(config, gemini, github, git):
    """같은 데이터 폴더로 서버를 다시 켠다."""
    services = build_services(config, gemini=gemini, github=github, git=git)
    services.indexing._executor = ImmediateExecutor()
    services.indexing.resume()
    return services


def test_서버를_다시_켜면_멈춘_작업을_이어서_한다(
    config, gemini, github, git, callbacks
):
    before = JobStore(config.data_dir / "jobs.db")
    before.request(REPOSITORY, 3)
    before.start(REPOSITORY)
    before.close()

    services = restart(config, gemini, github, git)

    assert services.jobs.get(REPOSITORY).status == "completed"
    assert callbacks[0]["json"]["user_ids"] == [3]
    services.jobs.close()


def test_계속_중단되는_작업은_실패로_끝낸다(config, gemini, github, git, callbacks):
    config = replace(config, max_indexing_attempts=2)
    before = JobStore(config.data_dir / "jobs.db")
    before.request(REPOSITORY)
    before.start(REPOSITORY)
    before.start(REPOSITORY)
    before.close()

    services = restart(config, gemini, github, git)

    assert services.jobs.get(REPOSITORY).error_code == "INDEXING_INTERRUPTED"
    assert callbacks[0]["json"]["status"] == "failed"
    services.jobs.close()


def test_git은_HTTPS가_아닌_주소를_열지_않는다(config, tmp_path):
    with pytest.raises(CloneError):
        GitService(config)._run("ls-remote", "--", tmp_path.as_uri())


def test_테스트와_예제는_임베딩하지_않는다(services, gemini, source):
    (source / "tests").mkdir()
    (source / "tests/test_login.py").write_text("def test_login(): ...\n")
    services.indexing.request(REPOSITORY)

    assert not any("test_login" in text for text in gemini.embedded)
    index = services.indexes.load(REPOSITORY)
    assert index.chunks[-1].path == "tests/test_login.py"


def test_테스트만_있는_저장소는_모두_임베딩한다(services, gemini, source):
    (source / "src").rename(source / "examples")
    services.indexing.request(REPOSITORY)

    assert len(gemini.embedded) == 2


def test_요청한_크기_제한은_서버를_다시_켜도_남는다(
    config, gemini, github, git, callbacks, source
):
    for number in range(6):
        (source / f"m{number}.py").write_text("value = 1\n" * 20_000)
    before = JobStore(config.data_dir / "jobs.db")
    before.request(REPOSITORY, 3, max_source_mb=1)
    before.close()

    services = restart(config, gemini, github, git)

    assert services.jobs.get(REPOSITORY).error_code == "REPOSITORY_SIZE_EXCEEDED"
    assert gemini.embedded == []
    services.jobs.close()


def test_예전_작업_파일에_없는_열을_더한다(config):
    path = config.data_dir / "jobs.db"
    JobStore(path).close()
    with sqlite3.connect(path) as connection:
        connection.execute("ALTER TABLE indexing_jobs DROP COLUMN max_source_mb")
    connection.close()

    jobs = JobStore(path)
    jobs.request(REPOSITORY, 1, max_source_mb=1)

    assert jobs.get(REPOSITORY).max_source_mb == 1
    jobs.close()
