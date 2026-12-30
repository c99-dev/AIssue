"""수정안을 보여 주기 전에 점검하고 고친다

수정안을 낸 AI는 이슈에 적힌 증상만 보고 고쳐, 그 코드를 쓰던 다른 동작을 깨뜨리는 일이
많았다. 새 대화에서 고친 코드와 그 영향을 받는 코드만 보여 주고 다시 따져 보게 한다.
앞의 대화를 이어 가지 않으므로 자기 답에 끌려가지 않는다. 도구로 찾게 하면 오갈 때마다
자료를 다시 보내야 해서, 필요한 코드를 미리 찾아 한 번에 준다.

문제를 제대로 찾고도 엉뚱하게 고치는 일이 있어, 고친 수정안도 새 대화에서 똑같이
점검한다. 점검을 통과한 수정안만 돌려준다.
"""

from collections.abc import Iterator
from dataclasses import dataclass

from app.clients.gemini_client import GeminiClient
from app.clients.gemini_conversation import Conversation, Tool, ToolCall
from app.core.config import Config
from app.core.exceptions import GenerationError
from app.generation import prompts
from app.generation.change_impact import find_impact
from app.generation.code_changes import (
    CHANGES_SCHEMA,
    FIX_CHANGES,
    FileChange,
    settle_changes,
)
from app.generation.code_tools import CodeTools
from app.generation.issue import Issue

# 직접 따라가 봐야 하는 입력의 수
MIN_CASES = 3
# 처음 낸 수정안과 고친 수정안을 점검하는 횟수
MAX_REVIEWS = 3

_ASK_CHANGES = (
    "문제를 찾았는데 changes가 비어 있습니다. problem에 적은 문제를 고친 수정안 전체를 "
    "fix_changes로 내세요. 고칠 방법이 없을 때만 빈 배열로 내세요."
)

SUBMIT_REVIEW = Tool(
    "submit_review",
    "점검을 끝낸다.",
    {
        "type": "object",
        "properties": {
            "cases": {
                "type": "array",
                "description": (
                    "고치기 전 코드와 수정안을 직접 따라가 본 입력. 이슈에 적힌 상황을 "
                    "빠짐없이 넣고, 기존 테스트나 부르는 곳에서 고른 이슈와 관계없는 "
                    "입력 3~6개를 더한다."
                ),
                "items": {
                    "type": "object",
                    "properties": {
                        "input": {"type": "string"},
                        "before": {
                            "type": "string",
                            "description": "고치기 전 결과나 테스트의 기댓값",
                        },
                        "trace": {
                            "type": "string",
                            "description": (
                                "수정안에서 이 입력이 지나는 줄과 그때 변수와 속성의 값. "
                                "값이 어디서 채워지는지 코드에서 확인한 것만 적는다. "
                                "목록이나 표에서 찾는 값은 그 값이 적힌 줄을 적고, "
                                "테스트의 기댓값을 결과로 옮겨 적지 않는다."
                            ),
                        },
                        "after": {"type": "string", "description": "수정안의 결과"},
                        "is_expected": {"type": "boolean"},
                    },
                    "required": ["input", "before", "trace", "after", "is_expected"],
                },
            },
            "problem": {
                "type": "string",
                "description": (
                    "수정안을 그대로 합치면 생기는 문제. 한국어 한두 문장. 없으면 빈 문자열"
                ),
            },
            "can_merge": {
                "type": "boolean",
                "description": "문제가 없어 그대로 합쳐도 되면 true",
            },
            "changes": {
                **CHANGES_SCHEMA,
                "description": (
                    "can_merge가 false면 문제를 고친 수정안 전체. 잘된 부분도 빼지 않는다. "
                    "true면 빈 배열"
                ),
            },
            "approach": {
                "type": "string",
                "description": (
                    "수정안을 고쳤으면 새 수정안이 무엇을 어떻게 바꾸는지 다시 쓴 해결 "
                    "방향. 앞 수정안의 문제는 적지 않는다. 한국어 마크다운. 고치지 "
                    "않았으면 빈 문자열"
                ),
            },
        },
        "required": ["cases", "problem", "can_merge", "changes", "approach"],
    },
)


@dataclass(frozen=True)
class Review:
    """점검을 통과한 수정안. 문제를 고치지 못했으면 changes가 비어 있다."""

    changes: list[FileChange]
    approach: str


class ChangeReviewer:
    def __init__(self, config: Config, gemini: GeminiClient):
        self._thinking_level = config.review_thinking_level
        self._gemini = gemini

    def review(
        self, tools: CodeTools, issue: Issue, approach: str, draft: list[FileChange]
    ) -> Iterator[dict]:
        """수정안을 점검하고 고치는 과정을 이벤트로 알리고 Review를 돌려준다."""
        changes, new_approach, problems = draft, approach, []
        while len(problems) < MAX_REVIEWS:
            yield {"type": "progress", "stage": "review"}
            tools = tools.for_new_conversation()
            conversation = self._gemini.start_conversation(
                review_prompt(tools, issue, new_approach, changes, problems),
                [SUBMIT_REVIEW, FIX_CHANGES],
                tools.task,
                max_output_tokens=16_384,
                thinking_level=self._thinking_level,
            )
            calls = _request(conversation, SUBMIT_REVIEW)
            if missing := _find_missing(calls[0].arguments):
                conversation.add_results([(call, missing) for call in calls])
                calls = _request(conversation, SUBMIT_REVIEW)
            result = calls[0].arguments
            if result.get("can_merge"):
                yield tools.add_step("review", "문제를 찾지 못했습니다.")
                return Review(changes, new_approach)

            problem = str(result.get("problem") or "").strip()
            problems.append(problem or "고칠 곳을 찾았습니다.")
            yield tools.add_step("review", problems[-1])
            if len(problems) == MAX_REVIEWS:
                break
            if not result.get("changes"):
                conversation.add_results([(call, _ASK_CHANGES) for call in calls])
                calls = _request(conversation, FIX_CHANGES)
            changes = yield from settle_changes(conversation, tools, calls, calls[0])
            if not changes:
                break
            new_approach = str(result.get("approach") or "").strip() or new_approach
        return Review([], approach)


def review_prompt(
    tools: CodeTools,
    issue: Issue,
    approach: str,
    draft: list[FileChange],
    problems: list[str],
) -> str:
    impact = find_impact(tools.snapshot, tools.search, issue.title, draft)
    return prompts.change_review(
        issue,
        approach,
        diffs=[(region.path, region.diff) for region in impact.regions],
        definitions=tools.show(impact.definitions),
        similar=tools.show(impact.similar),
        names=impact.names,
        uses=impact.uses,
        tests=tools.show(impact.tests),
        new_names=impact.new_names,
        problems=problems,
    )


def _request(conversation: Conversation, tool: Tool) -> list[ToolCall]:
    calls = conversation.request_calls([tool.name])
    if not calls:
        raise GenerationError("AI가 점검 결과를 제출하지 않았습니다.")
    return calls


def _find_missing(result: dict) -> str | None:
    """따져 보지 않고 낸 결론이면 다시 물을 말을 돌려준다."""
    cases = result.get("cases")
    cases = cases if isinstance(cases, list) else []
    if len(cases) < MIN_CASES:
        return (
            f"cases에 직접 따라가 본 입력이 {MIN_CASES}개보다 적습니다. 이슈의 상황과 "
            "기존 테스트의 입력을 고치기 전 코드와 수정안에 하나씩 넣어 본 결과를 적고 "
            "다시 결론을 내세요."
        )
    if result.get("can_merge") and any(
        isinstance(case, dict) and case.get("is_expected") is False for case in cases
    ):
        return (
            "is_expected가 false인 입력이 있는데 can_merge가 true입니다. 그 입력도 "
            "맞게 고친 수정안을 changes에 내세요."
        )
    return None
