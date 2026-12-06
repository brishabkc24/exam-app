"""Recounts every counting question that has a drawing, and says where the marked answer differs.

    python backend/tools/check_figures.py                  the whole bank
    python backend/tools/check_figures.py FILE [FILE ...]  only these files

A question is recounted when it asks "how many triangles", "how many squares",
"how many rectangles" or "how many straight lines" and its right option is a
whole number. Rectangles include squares, as they do on an exam paper. A drawing
whose question asks something else is listed as not recounted, so it gets read
by a person. Exit code 1 means a marked answer is wrong or a drawing is broken.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.figures import FigureError, figures_in  # noqa: E402
from figure_count import count_lines, count_rectangles, count_squares, count_triangles  # noqa: E402

ASKS = [
    (re.compile(r"how many\b[^?.]*\btriangles\b", re.IGNORECASE), "triangles", count_triangles),
    (re.compile(r"how many\b[^?.]*\bsquares\b", re.IGNORECASE), "squares", count_squares),
    (re.compile(r"how many\b[^?.]*\brectangles\b", re.IGNORECASE), "rectangles", count_rectangles),
    (re.compile(r"how many\b[^?.]*\bstraight lines\b", re.IGNORECASE), "straight lines", count_lines),
]


def main(arguments: list[str]) -> int:
    files = [Path(name) for name in arguments] or sorted((BACKEND / "seed" / "questions").glob("*.json"))
    drawn = recounted = 0
    problems: list[str] = []
    unread: list[str] = []
    for file in files:
        for number, item in enumerate(json.loads(file.read_text(encoding="utf-8")), start=1):
            where = f"{file.name}, question {number}"
            try:
                figures = figures_in(item.get("text", ""))
                figures_in(item.get("explanation", ""))
            except FigureError as error:
                problems.append(f"{where}: {error}")
                continue
            if not figures:
                continue
            drawn += 1
            asks = [(name, count) for pattern, name, count in ASKS if pattern.search(item["text"])]
            right = str(item["options"][item["answer"]]).strip() if item.get("kind", "mcq") == "mcq" else ""
            if len(figures) != 1 or len(asks) != 1 or not right.isdigit():
                unread.append(where)
                continue
            name, count = asks[0]
            found = count(figures[0])
            recounted += 1
            if found != int(right):
                problems.append(f"{where}: the drawing holds {found} {name}, but the marked answer is {right}")
    for place in unread:
        print("not recounted (read it yourself): " + place)
    for problem in problems:
        print("PROBLEM " + problem)
    print(f"{drawn} question(s) with a drawing, {recounted} recounted, {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main(sys.argv[1:]))
