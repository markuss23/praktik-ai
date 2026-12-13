"""Unit testy sdílených kontrol stavu kurzu."""

from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from api.enums import Status
from api.src.common.utils import assert_course_editable

EDITABLE = {Status.draft, Status.generated, Status.edited}


@pytest.mark.parametrize("status", list(Status))
def test_assert_course_editable(status):
    course = SimpleNamespace(status=status)
    if status in EDITABLE:
        assert_course_editable(course)
    else:
        with pytest.raises(HTTPException) as e:
            assert_course_editable(course)
        assert e.value.status_code == 400
