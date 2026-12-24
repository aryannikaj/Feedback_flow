import unicodedata


def normalize(text):
    if not isinstance(text, str):
        raise ValueError("Expected feedback text")
    result = " ".join(unicodedata.normalize("NFKC", text).casefold().split())
    if not 5 <= len(result) <= 5000:
        raise ValueError("Expected 5 to 5000 characters")
    return result
