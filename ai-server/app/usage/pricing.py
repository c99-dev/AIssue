"""모델 가격. https://aistudio.google.com/docs/pricing 에서 2026-12-28에 확인했다."""

from dataclasses import dataclass


@dataclass(frozen=True)
class TokenUsage:
    # 캐시에서 읽은 입력도 input에 들어 있다. 추론한 토큰은 출력 요금을 낸다.
    input: int = 0
    cached: int = 0
    output: int = 0


@dataclass(frozen=True)
class Price:
    """100만 토큰당 달러"""

    input: float
    cached: float = 0
    output: float = 0


PRICES = {
    "gemini-3.5-flash-lite": Price(input=0.30, cached=0.03, output=2.50),
    "gemini-embedding-2": Price(input=0.20),
}


def cost_usd(model: str, usage: TokenUsage) -> float | None:
    """가격표에 없는 모델은 0이 아니라 None으로 알린다."""
    price = PRICES.get(model)
    if price is None:
        return None
    return (
        (usage.input - usage.cached) * price.input
        + usage.cached * price.cached
        + usage.output * price.output
    ) / 1_000_000
