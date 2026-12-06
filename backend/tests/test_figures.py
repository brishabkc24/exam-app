"""Drawings in questions: what is allowed, and whether the counting tools count as a person would."""

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from app.catalog import QuestionError, clean_question
from app.figures import FigureError, figures_in, without_figures
from figure_count import count_lines, count_rectangles, count_squares, count_triangles


def one(spec: str):
    return figures_in(f"How many? [[fig 200 200: {spec}]]")[0]


def test_counts_match_the_textbook_answers():
    cevian = one("L 20 140 180 140; L 20 140 100 20; L 180 140 100 20; L 100 20 100 140")
    assert count_triangles(cevian) == 3
    two_cevians = one("P 100 20 20 140 180 140; L 100 20 70 140; L 100 20 130 140")
    assert count_triangles(two_cevians) == 6
    midlines = one("P 100 20 20 180 180 180; L 60 100 140 100; L 60 100 100 180; L 140 100 100 180")
    assert count_triangles(midlines) == 5
    diagonals = one("R 20 20 160 160; L 20 20 180 180; L 180 20 20 180")
    assert (count_triangles(diagonals), count_squares(diagonals)) == (8, 1)
    grid2 = one("R 0 0 100 100; L 50 0 50 100; L 0 50 100 50")
    assert (count_squares(grid2), count_rectangles(grid2), count_triangles(grid2), count_lines(grid2)) == (5, 9, 0, 6)
    grid3 = one("R 0 0 90 90; L 30 0 30 90; L 60 0 60 90; L 0 30 90 30; L 0 60 90 60")
    assert (count_squares(grid3), count_rectangles(grid3)) == (14, 36)


def test_pieces_on_one_line_are_joined():
    # The base is drawn as two pieces that meet; it is still one line, and the big triangle still counts.
    pieces = one("L 20 140 100 140; L 100 140 180 140; L 20 140 100 20; L 180 140 100 20; L 100 20 100 140")
    assert count_triangles(pieces) == 3
    assert count_lines(pieces) == 4


def test_a_broken_drawing_is_refused():
    for text in (
        "A figure [[fig 200: L 0 0 1 1]]",
        "A figure [[fig 200 200: L 0 0 1]]",
        "A figure [[fig 200 200: Z 0 0 1 1]]",
        "A figure [[fig 200 200: L 0 0 0 0]]",
        "A figure [[fig 200 200: T 5 5 <b>]]",
        "A figure [[fig 200 200: L 0 0 10 10",
    ):
        with pytest.raises(FigureError):
            figures_in(text)
    assert without_figures("Count. [[fig 10 10: L 0 0 5 5]] Now.") == "Count. [figure] Now."


def test_the_server_checks_drawings_in_questions():
    question = {
        "subject": "mat",
        "topic": "Figure Counting",
        "text": "How many triangles are there in the figure? [[fig 200 160: P 100 20 20 140 180 140; L 100 20 100 140]]",
        "options": ["2", "3", "4", "5"],
        "answer": 1,
        "explanation": "Two small ones and the whole.",
    }
    assert clean_question(question, {"mat"})["text"].endswith("]]")
    with pytest.raises(QuestionError):
        clean_question({**question, "text": "How many? [[fig 200 160: Q 1 2]]"}, {"mat"})
    with pytest.raises(QuestionError):
        clean_question({**question, "options": ["2", "3", "4", "[[fig 10 10: L 0 0 5 5]]"]}, {"mat"})
