"""도구를 쓰는 Gemini 대화"""

from collections.abc import Callable
from dataclasses import dataclass, field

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


Send = Callable[
    [list[types.Content], types.GenerateContentConfig], types.GenerateContentResponse
]


class Conversation:
    """모델과 주고받은 내용을 기억한다.

    모델이 보낸 내용에는 다음 호출에 꼭 필요한 thought_signature가 들어 있어 고치지
    않고 그대로 다시 보낸다.
    """

    def __init__(
        self,
        send: Send,
        prompt: str,
        tools: list[Tool],
        *,
        max_output_tokens: int,
        thinking_level: str,
    ):
        self._send = send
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
        calling = types.FunctionCallingConfig(
            mode="ANY", allowed_function_names=[only] if only else None
        )
        response = self._send(
            self._contents,
            types.GenerateContentConfig(
                max_output_tokens=self._max_output_tokens,
                thinking_config=self._thinking,
                tools=self._tools,
                tool_config=types.ToolConfig(function_calling_config=calling),
            ),
        )
        content = response.candidates[0].content if response.candidates else None
        parts = (content.parts if content else None) or []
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
            self._contents.append(content)
        return calls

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
