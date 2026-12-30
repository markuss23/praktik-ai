"""
Controllers pro práci s kurzy.
Rozděleno podle CRUD operací.
"""

from api.src.courses.controllers.create import (
    create_course,
    upload_course_file,
    create_course_link,
)
from api.src.courses.controllers.read import (
    get_courses,
    get_course,
    get_course_files,
    get_course_links,
)
from api.src.courses.controllers.update import (
    update_course,
    update_course_status,
    update_course_published,
)
from api.src.courses.controllers.delete import (
    delete_course,
    delete_course_file,
    delete_course_link,
)
from api.src.courses.controllers.recommended import (
    get_recommended_courses,
)
from api.src.courses.controllers.image import (
    upload_course_image,
    delete_course_image,
    get_course_image,
)
from api.src.courses.controllers.export import export_course

__all__ = [
    # Create operations
    "create_course",
    "upload_course_file",
    "create_course_link",
    # Read operations
    "get_courses",
    "get_course",
    "get_course_files",
    "get_course_links",
    "get_recommended_courses",
    # Update operations
    "update_course",
    "update_course_status",
    "update_course_published",
    # Delete operations
    "delete_course",
    "delete_course_file",
    "delete_course_link",
    # Náhledový obrázek
    "upload_course_image",
    "delete_course_image",
    "get_course_image",
    # Export
    "export_course",
]
