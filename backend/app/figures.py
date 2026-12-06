"""Line drawings inside a question's text.

A question may carry a small drawing, written in the text itself so that it
travels with the question everywhere the text goes:

    How many triangles are there in the figure? [[fig 200 160: L 20 140 180 140; L 20 140 100 20; L 180 140 100 20; L 100 20 100 140]]

`fig W H:` gives the size of the drawing board, then come the strokes, parted
by semicolons:

    L x1 y1 x2 y2        a straight line
    P x1 y1 x2 y2 ...    a closed shape through three or more corners
    R x y w h            a rectangle from its top-left corner
    C cx cy r            a circle
    D x y                a dot
    T x y label          a short label (letters, digits, spaces and + - ' only)

x runs right and y runs down, as on a screen. The website draws it; the tools in
backend/tools count what is in it.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from fractions import Fraction

FIGURE = re.compile(r"\[\[fig\s+([^\]:]*):([^\]]*)\]\]")
OPENING = re.compile(r"\[\[\s*fig", re.IGNORECASE)
NUMBER = re.compile(r"^-?\d+(\.\d+)?$")
LABEL = re.compile(r"^[A-Za-z0-9 +\-']{1,12}$")
MAX_STROKES = 80
COUNTS = {"L": 4, "R": 4, "C": 3, "D": 2}

Point = tuple[Fraction, Fraction]


class FigureError(ValueError):
    """A drawing that cannot be drawn. The message says what is wrong with it."""


@dataclass
class Figure:
    width: Fraction
    height: Fraction
    segments: list[tuple[Point, Point]] = field(default_factory=list)
    circles: list[tuple[Point, Fraction]] = field(default_factory=list)
    dots: list[Point] = field(default_factory=list)
    labels: list[tuple[Point, str]] = field(default_factory=list)


def _numbers(words: list[str], what: str) -> list[Fraction]:
    for word in words:
        if not NUMBER.match(word):
            raise FigureError(f'"{word}" in {what} is not a number.')
    return [Fraction(word) for word in words]


def _figure(size: str, body: str) -> Figure:
    board = size.split()
    if len(board) != 2:
        raise FigureError('A figure starts with its width and height: "[[fig 200 160: ...]]".')
    width, height = _numbers(board, "the figure's size")
    if not (0 < width <= 1000 and 0 < height <= 1000):
        raise FigureError("A figure's width and height must be between 1 and 1000.")
    figure = Figure(width, height)
    strokes = [stroke.strip() for stroke in body.split(";") if stroke.strip()]
    if not strokes:
        raise FigureError("A figure has nothing drawn in it.")
    if len(strokes) > MAX_STROKES:
        raise FigureError(f"A figure may hold at most {MAX_STROKES} strokes.")
    for stroke in strokes:
        kind, *words = stroke.split()
        if kind == "T":
            if len(words) < 3:
                raise FigureError(f'The label "{stroke}" needs a place and some text.')
            x, y = _numbers(words[:2], f'"{stroke}"')
            label = " ".join(words[2:])
            if not LABEL.match(label):
                raise FigureError(f'The label "{label}" may hold only letters, digits, spaces and + - \'.')
            figure.labels.append(((x, y), label))
            continue
        if kind == "P":
            values = _numbers(words, f'"{stroke}"')
            if len(values) < 6 or len(values) % 2:
                raise FigureError(f'The shape "{stroke}" needs three or more corners.')
            corners = [(values[at], values[at + 1]) for at in range(0, len(values), 2)]
            figure.segments.extend(zip(corners, corners[1:] + corners[:1]))
            continue
        if kind not in COUNTS:
            raise FigureError(f'"{kind}" is not a stroke. Use L, P, R, C, D or T.')
        values = _numbers(words, f'"{stroke}"')
        if len(values) != COUNTS[kind]:
            raise FigureError(f'"{stroke}" needs {COUNTS[kind]} numbers.')
        if kind == "L":
            a, b = (values[0], values[1]), (values[2], values[3])
            if a == b:
                raise FigureError(f'The line "{stroke}" has no length.')
            figure.segments.append((a, b))
        elif kind == "R":
            x, y, w, h = values
            if w <= 0 or h <= 0:
                raise FigureError(f'The rectangle "{stroke}" needs a width and a height above zero.')
            corners = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
            figure.segments.extend(zip(corners, corners[1:] + corners[:1]))
        elif kind == "C":
            if values[2] <= 0:
                raise FigureError(f'The circle "{stroke}" needs a radius above zero.')
            figure.circles.append(((values[0], values[1]), values[2]))
        else:
            figure.dots.append((values[0], values[1]))
    return figure


def figures_in(text: str) -> list[Figure]:
    """Every drawing in a piece of text, or a FigureError for one that is not well formed."""
    found = [_figure(match.group(1), match.group(2)) for match in FIGURE.finditer(text)]
    if len(OPENING.findall(text)) != len(found):
        raise FigureError('A figure is not closed, or not written as "[[fig W H: ...]]".')
    return found


def without_figures(text: str, mark: str = "[figure]") -> str:
    """The text with each drawing replaced by a short mark, for lists and for reading aloud."""
    return FIGURE.sub(mark, text)
