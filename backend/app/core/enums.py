from enum import StrEnum


class FeedbackCategory(StrEnum):
    BUG = "Bug Report"
    FEATURE = "Feature Request"
    PRAISE = "General Praise"


class FeedbackUrgency(StrEnum):
    URGENT = "Urgent"
    NORMAL = "Normal"


class ReviewStatus(StrEnum):
    NEW = "New"
    REVIEW = "In Review"
    RESOLVED = "Resolved"


class ClassificationStatus(StrEnum):
    PENDING = "Pending"
    CLASSIFIED = "Classified"
    FAILED = "Failed"


class FeedbackSource(StrEnum):
    WEB = "Web"
    MOBILE = "Mobile Application"
    EMAIL = "Email"
    SUPPORT = "Customer Support"
