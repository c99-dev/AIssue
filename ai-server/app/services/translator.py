"""저장소 설명 번역"""

from app.core.prompts import prompts
from app.services.gemini_service import GeminiService


class Translator:
    def __init__(self, gemini: GeminiService):
        self._gemini = gemini

    def to_korean(self, text: str) -> str:
        if is_korean(text):
            return text
        return self._gemini.generate(prompts.translation(text), max_output_tokens=1024)


def is_korean(text: str) -> bool:
    """글자 중 한글이 30% 이상이면 한국어로 본다."""
    letters = [char for char in text if char.isalpha()]
    korean = sum("가" <= char <= "힣" for char in letters)
    return bool(letters) and korean / len(letters) >= 0.3
