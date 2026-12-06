"""Counts the shapes in a question's drawing, exactly, so a counting question can be checked.

A shape counts when each of its sides lies along lines that are drawn: the big
triangle made of four small ones counts, as it does on a real paper. Lines that
run on from each other, or overlap, are first joined into single straight lines.

    count_triangles(figure)    every triangle
    count_rectangles(figure)   every rectangle, squares included
    count_squares(figure)      every square
    count_lines(figure)        every straight line, once it has been joined up
"""

from __future__ import annotations

import sys
from fractions import Fraction
from itertools import combinations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.figures import Figure, Point  # noqa: E402


def _cross(o: Point, a: Point, b: Point) -> Fraction:
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])


def _along(a: Point, b: Point, p: Point) -> Fraction:
    """How far along the line from a to b the point p sits (0 at a, 1 at b). p must be on the line."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    return (p[0] - a[0]) / dx if dx else (p[1] - a[1]) / dy


def joined_lines(figure: Figure) -> list[tuple[Point, Point]]:
    """The drawing's straight lines, with pieces that touch or overlap on one line joined into one."""
    groups: list[list[tuple[Point, Point]]] = []
    for a, b in figure.segments:
        for group in groups:
            c, d = group[0]
            if _cross(c, d, a) == 0 and _cross(c, d, b) == 0:
                group.append((a, b))
                break
        else:
            groups.append([(a, b)])
    lines: list[tuple[Point, Point]] = []
    for group in groups:
        base_a, base_b = group[0]
        spans = sorted(tuple(sorted((_along(base_a, base_b, a), _along(base_a, base_b, b)))) for a, b in group)
        start, end = spans[0]
        merged: list[tuple[Fraction, Fraction]] = []
        for low, high in spans[1:]:
            if low <= end:
                end = max(end, high)
            else:
                merged.append((start, end))
                start, end = low, high
        merged.append((start, end))
        for low, high in merged:
            point = lambda t: (base_a[0] + (base_b[0] - base_a[0]) * t, base_a[1] + (base_b[1] - base_a[1]) * t)  # noqa: E731
            lines.append((point(low), point(high)))
    return lines


def _meeting(first: tuple[Point, Point], second: tuple[Point, Point]) -> Point | None:
    (a, b), (c, d) = first, second
    r = (b[0] - a[0], b[1] - a[1])
    s = (d[0] - c[0], d[1] - c[1])
    denominator = r[0] * s[1] - r[1] * s[0]
    if denominator == 0:
        return None  # parallel; lines on one line were joined already
    t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / denominator
    u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / denominator
    if 0 <= t <= 1 and 0 <= u <= 1:
        return (a[0] + r[0] * t, a[1] + r[1] * t)
    return None


def _web(figure: Figure) -> tuple[list[Point], set[frozenset[Point]]]:
    """The corners of the drawing, and which pairs of corners have a drawn line running between them."""
    lines = joined_lines(figure)
    on_line: list[set[Point]] = [{a, b} for a, b in lines]
    for (i, first), (j, second) in combinations(enumerate(lines), 2):
        point = _meeting(first, second)
        if point is not None:
            on_line[i].add(point)
            on_line[j].add(point)
    corners = sorted(set().union(*on_line)) if on_line else []
    linked = {frozenset(pair) for points in on_line for pair in combinations(points, 2)}
    return corners, linked


def count_lines(figure: Figure) -> int:
    return len(joined_lines(figure))


def count_triangles(figure: Figure) -> int:
    corners, linked = _web(figure)
    total = 0
    for a, b, c in combinations(corners, 3):
        if frozenset((a, b)) in linked and frozenset((b, c)) in linked and frozenset((a, c)) in linked and _cross(a, b, c) != 0:
            total += 1
    return total


def _rectangles(figure: Figure, square: bool) -> int:
    corners, linked = _web(figure)
    known = set(corners)
    found = 0
    for a in corners:
        for b in corners:
            if a == b or frozenset((a, b)) not in linked:
                continue
            side = (b[0] - a[0], b[1] - a[1])
            for c in corners:
                if c in (a, b) or frozenset((b, c)) not in linked:
                    continue
                turn = (c[0] - b[0], c[1] - b[1])
                if side[0] * turn[0] + side[1] * turn[1] != 0:
                    continue
                if square and side[0] ** 2 + side[1] ** 2 != turn[0] ** 2 + turn[1] ** 2:
                    continue
                d = (a[0] + turn[0], a[1] + turn[1])
                if d in known and frozenset((c, d)) in linked and frozenset((d, a)) in linked:
                    found += 1
    return found // 8  # each one is met from four corners, both ways round


def count_rectangles(figure: Figure) -> int:
    return _rectangles(figure, square=False)


def count_squares(figure: Figure) -> int:
    return _rectangles(figure, square=True)
