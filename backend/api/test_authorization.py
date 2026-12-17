"""Unit testy autorizačních funkcí: vlastník / garant / superadmin."""

from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from api.authorization import (
    validate_guarantor_or_superadmin,
    validate_owner_or_superadmin,
    validate_ownership,
    validate_superadmin,
)

OWNER_ID = 1
RESOURCE = SimpleNamespace(get_owner_id=lambda: OWNER_ID)


def user(role, user_id=2):
    return SimpleNamespace(role=role, user_id=user_id)


def allowed(check, *args, **kwargs) -> bool:
    try:
        check(*args, **kwargs)
    except HTTPException as e:
        assert e.status_code == 403
        return False
    return True


OWNER = user("lector", OWNER_ID)
CASES = {
    "vlastník": OWNER,
    "cizí lektor": user("lector"),
    "student": user("user"),
    "garant": user("guarantor"),
    "superadmin": user("superadmin"),
}


@pytest.mark.parametrize(
    ("who", "ownership", "owner_or_super", "guarantor_or_super", "super_only"),
    [
        ("vlastník", True, True, False, False),
        ("cizí lektor", False, False, False, False),
        ("student", False, False, False, False),
        ("garant", True, False, True, False),
        ("superadmin", True, True, True, True),
    ],
)
def test_role_matrix(who, ownership, owner_or_super, guarantor_or_super, super_only):
    u = CASES[who]
    assert allowed(validate_ownership, RESOURCE, u) is ownership
    assert allowed(validate_owner_or_superadmin, RESOURCE, u) is owner_or_super
    assert allowed(validate_guarantor_or_superadmin, RESOURCE, u) is guarantor_or_super
    assert allowed(validate_superadmin, u) is super_only


def test_ownership_without_elevated_roles():
    assert not allowed(
        validate_ownership, RESOURCE, CASES["garant"], allow_elevated=False
    )
    assert allowed(validate_ownership, RESOURCE, OWNER, allow_elevated=False)


@pytest.mark.parametrize(
    "check",
    [
        validate_ownership,
        validate_owner_or_superadmin,
        validate_guarantor_or_superadmin,
    ],
)
def test_missing_resource_404(check):
    with pytest.raises(HTTPException) as e:
        check(None, CASES["superadmin"], "kurz")
    assert e.value.status_code == 404
