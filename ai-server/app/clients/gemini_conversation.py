"""도구를 쓰는 Gemini 대화"""

from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Protocol

from google.genai import types


@dataclass(frozen=True)
class Tool:
    """모델이 부를 수 있는 함수. parameters는 JSON Schema다."""

    name: str
    description: str
    parameters: dict


@dataclass(frozen=True)
class ToolCall:
    name: str
    arguments: dict = field(default_factory=dict)
    id: str | None = None


class Backend(Protocol):
    """대화가 모델을 부르는 방법. GeminiClient가 구현한다."""

    def send(
        self, contents: list[types.Content], config: types.GenerateContentConfig
    ) -> types.GenerateContentResponse: ...

    def stream(
        self, contents: list[types.Content], config: types.GenerateContentConfig
    ) -> Iterator[types.GenerateContentResponse]: ...


class AnswerStream:
    """모델이 쓰는 글을 조각으로 돌려준다. 다 읽은 뒤 calls에 부르려는 도구가 들어 있다."""

    def __init__(self, texts: Iterator[str]):
        self._texts = texts
        self.calls: list[ToolCall] = []

    def __iter__(self) -> Iterator[str]:
        return self._texts


class Conversation:
    """모델과 주고받은 내용을 기억한다.

    모델이 보낸 part에는 다음 호출에 꼭 필요한 thought_signature가 들어 있어 고치지
    않고 그대로 다시 보낸다.
    """

    def __init__(
        self,
        backend: Backend,
        prompt: str,
        tools: list[Tool],
        *,
        max_output_tokens: int,
        thinking_level: str,
    ):
        self._backend = backend
        self._contents = [
            types.Content(role="user", parts=[types.Part.from_text(text=prompt)])
        ]
        self._tools = [
            types.Tool(
                function_declarations=[
                    types.FunctionDeclaration(
                        name=tool.name,
                        description=tool.description,
                        parameters_json_schema=tool.parameters,
                    )
                    for tool in tools
                ]
            )
        ]
        self._max_output_tokens = max_output_tokens
        self._thinking = types.ThinkingConfig(thinking_level=thinking_level)

    def request_calls(self, only: str | None = None) -> list[ToolCall]:
        """모델이 부르려는 도구를 받는다. only를 주면 그 도구만 부를 수 있다."""
        config = self._config("ANY", [only] if only else None)
        response = self._backend.send(self._contents, config)
        return self._remember(_parts(response))

    def stream(self, *, can_call: bool) -> AnswerStream:
        """답변을 쓰는 대로 받는다. can_call이 거짓이면 도구를 부르지 않고 답하게 한다."""
        config = self._config("AUTO" if can_call else "NONE")

        def texts() -> Iterator[str]:
            parts: list[types.Part] = []
            for chunk in self._backend.stream(self._contents, config):
                for part in _parts(chunk):
                    parts.append(part)
                    if part.text and not part.thought:
                        yield part.text
            answer.calls = self._remember(parts)

        answer = AnswerStream(texts())
        return answer

    def add_results(self, results: list[tuple[ToolCall, str]]) -> None:
        """request_calls가 준 모든 호출의 결과를 같은 순서로 돌려준다."""
        self._contents.append(
            types.Content(
                role="user",
                parts=[
                    types.Part(
                        function_response=types.FunctionResponse(
                            id=call.id, name=call.name, response={"result": result}
                        )
                    )
                    for call, result in results
                ],
            )
        )

    def _config(
        self, mode: str, allowed: list[str] | None = None
    ) -> types.GenerateContentConfig:
        calling = types.FunctionCallingConfig(mode=mode, allowed_function_names=allowed)
        return types.GenerateContentConfig(
            max_output_tokens=self._max_output_tokens,
            thinking_config=self._thinking,
            tools=self._tools,
            tool_config=types.ToolConfig(function_calling_config=calling),
        )

    def _remember(self, parts: list[types.Part]) -> list[ToolCall]:
        """도구를 불렀으면 모델이 보낸 내용을 대화에 남기고 부른 도구를 돌려준다."""
        calls = [
            ToolCall(
                part.function_call.name,
                part.function_call.args or {},
                part.function_call.id,
            )
            for part in parts
            if part.function_call
        ]
        if calls:
            self._contents.append(types.Content(role="model", parts=parts))
        return calls


def _parts(response: types.GenerateContentResponse) -> list[types.Part]:
    content = response.candidates[0].content if response.candidates else None
    return (content.parts if content else None) or []
