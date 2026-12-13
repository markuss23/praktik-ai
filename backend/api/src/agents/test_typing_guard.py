"""Unit testy kontroly rychlosti psaní (typing_guard)."""

from datetime import UTC, datetime, timedelta

from api.src.agents.typing_guard import FREE_CHARS, inserted_chars, typed_too_fast


def ago(seconds: float) -> datetime:
    return datetime.now(UTC) - timedelta(seconds=seconds)


def test_inserted_chars_counts_only_new_words():
    assert inserted_chars("", "ahoj světe") == 10
    assert inserted_chars("ahoj světe", "ahoj světe") == 0
    assert inserted_chars("ahoj světe", "ahoj krásný světe") == len("krásný ")


def test_short_answer_is_free():
    assert not typed_too_fast("", "x" * FREE_CHARS, since=ago(0))


def test_pasted_long_text_too_fast():
    assert typed_too_fast("", "slovo " * 100, since=ago(1))


def test_same_text_after_enough_time_ok():
    text = "slovo " * 100
    assert not typed_too_fast("", text, since=ago(60))


def test_small_edit_of_previous_answer_ok():
    previous = "slovo " * 100
    assert not typed_too_fast(previous, previous + "doplněk", since=ago(0))
