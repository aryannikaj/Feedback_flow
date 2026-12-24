from pydantic import BaseModel


class Error(BaseModel):
    code: str
    message: str


errors = {
    code: {"model": Error, "description": message}
    for code, message in [
        (422, "Invalid request"),
        (500, "Unexpected error"),
        (503, "Database unavailable"),
    ]
}
missing = {404: {"model": Error, "description": "Feedback not found"}}
