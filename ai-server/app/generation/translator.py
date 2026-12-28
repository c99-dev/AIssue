"""저장소 설명 번역"""

from app.clients.gemini_client import GeminiClient
from app.generation import prompts
from app.usage.ai_task import AiTask, Feature


class Translator:
    def __init__(self, gemini: GeminiClient):
        self._gemini = gemini

    def to_korean(self, text: str) -> str:
        if is_korean(text):
            return text
        return self._gemini.generate(
            prompts.translation(text),
            AiTask(Feature.TRANSLATION),
            max_output_tokens=512,
        )


def is_korean(text: str) -> bool:
    """글자 중 한글이 30% 이상이면 한국어로 본다."""
    letters = [char for char in text if char.isalpha()]
    korean = sum("가" <= char <= "힣" for char in letters)
    return bool(letters) and korean / len(letters) >= 0.3
