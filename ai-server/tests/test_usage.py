import pytest

from app.core.repository import RepositoryRef
from app.usage.ai_task import AiTask, Feature
from app.usage.pricing import TokenUsage, cost_usd
from app.usage.usage_store import UsageStore

LLM = "gemini-3.5-flash-lite"


@pytest.fixture
def usage(tmp_path):
    store = UsageStore(tmp_path / "usage.db")
    yield store
    store.close()


def record(usage, task, model=LLM, tokens=None, is_success=True):
    tokens = tokens or TokenUsage(1000, 0, 100)
    usage.record(task, model, tokens, seconds=1.5, is_success=is_success)


def test_캐시에서_읽은_입력은_싼_요금으로_계산한다():
    usage = TokenUsage(input=1_000_000, cached=400_000, output=100_000)

    assert cost_usd(LLM, usage) == pytest.approx(0.6 * 0.3 + 0.4 * 0.03 + 0.1 * 2.5)
    assert cost_usd("모르는 모델", usage) is None


def test_여러_번_부른_호출을_작업별로_묶는다(usage):
    analysis = AiTask(Feature.ISSUE_ANALYSIS, RepositoryRef("pallets", "click"))
    record(usage, analysis)
    record(usage, analysis, is_success=False)
    record(usage, AiTask(Feature.TRANSLATION))

    summary = usage.summarize(30)

    assert (summary["total"]["tasks"], summary["total"]["calls"]) == (2, 3)
    assert [item["feature"] for item in summary["by_feature"]] == [
        "issue_analysis",
        "translation",
    ]
    assert len(summary["by_day"]) == 1
    latest, first = summary["recent_tasks"]
    assert (latest["feature"], latest["repository"]) == ("translation", None)
    assert first["repository"] == "pallets/click"
    assert (first["calls"], first["failed_calls"]) == (2, 1)
    assert first["duration_ms"] == 3000
    assert first["cost_usd"] == pytest.approx(2 * (0.0003 + 0.00025))


def test_가격을_모르는_호출은_0원이_아니라_따로_센다(usage):
    record(usage, AiTask(Feature.CHAT), model="모르는 모델")

    assert usage.summarize(30)["total"]["unpriced_calls"] == 1


def test_기간이_지난_호출은_빼고_센다(usage):
    record(usage, AiTask(Feature.CHAT))
    usage._connection.execute("UPDATE ai_calls SET called_at = '2020-01-01T00:00:00'")

    summary = usage.summarize(365)
    assert summary["total"]["calls"] == 0
    assert summary["recent_tasks"] == []


def test_기록에_실패해도_예외를_던지지_않는다(usage):
    usage._connection.execute("DROP TABLE ai_calls")

    record(usage, AiTask(Feature.CHAT))


def test_사용량을_조회하고_잘못된_기간은_거부한다(client, services):
    record(services.usage, AiTask(Feature.CHAT))

    assert client.get("/usage?days=7").json["total"]["calls"] == 1
    for days in ("0", "366", "-1", "x", "²"):
        assert client.get(f"/usage?days={days}").status_code == 400
