"""API 응답 코드와 연결되는 애플리케이션 예외

error_code는 Express와 화면이 실패 원인을 구분하는 데 쓴다. 원인을 감싸서 다시
던지면 코드가 사라지므로, 잡은 예외는 그대로 전달한다.
"""


class AppError(Exception):
    error_code = "INTERNAL_ERROR"
    status_code = 500

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class ConfigurationError(AppError):
    error_code = "SERVER_NOT_CONFIGURED"
    status_code = 503


class ValidationError(AppError):
    error_code = "VALIDATION_ERROR"
    status_code = 400


class RepositoryNotFoundError(AppError):
    error_code = "REPOSITORY_NOT_FOUND"
    status_code = 404


class RepositoryTooLargeError(AppError):
    error_code = "REPOSITORY_SIZE_EXCEEDED"
    status_code = 413


class NoSourceFilesError(AppError):
    error_code = "NO_SOURCE_FILES"
    status_code = 422


class GitHubError(AppError):
    error_code = "GITHUB_ERROR"
    status_code = 502


class CloneError(AppError):
    error_code = "REPOSITORY_CLONE_FAILED"
    status_code = 502


class IndexNotFoundError(AppError):
    error_code = "INDEX_NOT_FOUND"
    status_code = 404


class EmbeddingError(AppError):
    error_code = "EMBEDDING_FAILED"
    status_code = 502


class GenerationError(AppError):
    error_code = "GENERATION_FAILED"
    status_code = 502
