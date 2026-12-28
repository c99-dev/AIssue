"""오류 응답 형식. 성공하면 감싸지 않고 결과만 돌려준다."""


def error_response(error_code: str, message: str, status_code: int):
    return {"error_code": error_code, "message": message}, status_code
