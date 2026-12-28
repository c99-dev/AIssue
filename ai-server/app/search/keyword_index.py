"""낱말로 코드를 찾는 BM25 검색"""

import math
import re
from collections import Counter, defaultdict

import numpy as np

from app.search.code_chunk import CodeChunk

_WORD = re.compile(r"[A-Za-z_][A-Za-z0-9_]*|\d+")
_SUBWORD = re.compile(r"[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+")


def tokenize(text: str) -> list[str]:
    """식별자를 원형과 낱말로 함께 나눈다. (getUserName → getusername, get, user, name)"""
    tokens = []
    for word in _WORD.findall(text):
        lowered = word.lower()
        tokens.append(lowered)
        parts = [part.lower() for part in _SUBWORD.findall(word)]
        if len(parts) > 1:
            tokens.extend(parts)
    return tokens


class KeywordIndex:
    """함수명, 오류명, 파일 경로처럼 정확한 낱말을 찾는 BM25 검색"""

    def __init__(self, chunks: list[CodeChunk], k1: float = 1.2, b: float = 0.75):
        postings: dict[str, list[tuple[int, int]]] = defaultdict(list)
        lengths = np.zeros(len(chunks), dtype=np.float32)
        for index, chunk in enumerate(chunks):
            counts = Counter(tokenize(f"{chunk.title}\n{chunk.content}"))
            lengths[index] = sum(counts.values())
            for token, count in counts.items():
                postings[token].append((index, count))

        normalizer = k1 * (1 - b + b * lengths / max(float(lengths.mean()), 1.0))
        self._size = len(chunks)
        self._weights = {}
        for token, entries in postings.items():
            ids, counts = np.array(entries, dtype=np.int32).T
            idf = math.log(1 + (self._size - len(ids) + 0.5) / (len(ids) + 0.5))
            weights = idf * counts * (k1 + 1) / (counts + normalizer[ids])
            self._weights[token] = (ids, weights.astype(np.float32))

    def search(self, query: str, limit: int) -> list[int]:
        scores = np.zeros(self._size, dtype=np.float32)
        for token in set(tokenize(query)):
            if token in self._weights:
                ids, weights = self._weights[token]
                scores[ids] += weights
        order = np.argsort(-scores, kind="stable")[:limit]
        return [int(index) for index in order if scores[index] > 0]
