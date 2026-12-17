from datetime import datetime

from pydantic import Field

from api.src.catalogs.schemas import CourseBlock, CourseTarget, CourseSubject
from api.src.common.schemas import ORMModel
from api.enums import Status


class FeedbackAuthor(ORMModel):
    user_id: int
    display_name: str | None


class FeedbackModule(ORMModel):
    module_id: int
    title: str


class FeedbackCourse(ORMModel):
    course_id: int
    title: str
    status: Status
    modules_count_ai_generated: int
    course_block: CourseBlock | None = None
    course_target: CourseTarget | None = None
    course_subject: CourseSubject | None = None


class FeedbackItem(ORMModel):
    feedback_id: int
    feedback: str
    reply: str | None
    is_resolved: bool
    module_id: int
    content_type: str | None
    content_ref: str | None
    module: FeedbackModule
    author: FeedbackAuthor
    created_at: datetime


class FeedbackSection(ORMModel):
    course: FeedbackCourse
    feedbacks: list[FeedbackItem]


class FeedbackCreate(ORMModel):
    module_id: int
    feedback: str
    content_type: str | None = Field(default=None, max_length=20)
    content_ref: str | None = Field(default=None, max_length=100)


class FeedbackReply(ORMModel):
    reply: str


class FeedbackResolve(ORMModel):
    is_resolved: bool
