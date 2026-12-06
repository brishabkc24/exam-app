"""A second, blind answer to every question in a batch, and where it differs from the marked one.

    python backend/tools/double_check.py blind FILE              the questions without their answers
    python backend/tools/double_check.py compare FILE ANSWERS    where a second solver disagrees

`blind` prints each multiple-choice question with its options lettered A to D and
nothing that gives the answer away. Someone who has not seen the file works each
one out and writes an answers file, one line a question:

    1: B
    2: D
    3: ?    the options are all wrong, 2 + 2 is 4

A letter is their answer; "?" means they could not settle on one, with the
reason after it. `compare` then lists every question where their letter is not
the marked one, and every "?". Questions with a drawing are left to
check_figures.py, and cards have no options to choose from, so both are skipped.
Exit code 1 means there is something to look at.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.figures import FIGURE  # noqa: E402

LINE = re.compile(r"^\s*(\d+)\s*[:.)]\s*([A-Da-d?])\b\s*(.*)$")


def asked(file: Path) -> list[tuple[int, dict]]:
    items = json.loads(file.read_text(encoding="utf-8"))
    return [
        (number, item)
        for number, item in enumerate(items, start=1)
        if item.get("kind", "mcq") == "mcq" and not FIGURE.search(item["text"])
    ]


def blind(file: Path) -> int:
    for number, item in asked(file):
        print(f'{number}. {item["text"]}')
        for letter, option in zip("ABCD", item["options"]):
            print(f"   {letter}) {option}")
    return 0


def compare(file: Path, answers: Path) -> int:
    given: dict[int, tuple[str, str]] = {}
    for line in answers.read_text(encoding="utf-8").splitlines():
        match = LINE.match(line)
        if match:
            given[int(match.group(1))] = (match.group(2).upper(), match.group(3).strip())
    differ = missing = 0
    for number, item in asked(file):
        marked = "ABCD"[item["answer"]]
        if number not in given:
            missing += 1
            print(f"NO ANSWER {number}. {item['text']}")
            continue
        letter, note = given[number]
        if letter == marked:
            continue
        differ += 1
        print(f"DIFFERS {number}. marked {marked}, second answer {letter}{' (' + note + ')' if note else ''}")
        print(f"   {item['text']}")
        for place, option in zip("ABCD", item["options"]):
            print(f"   {place}) {option}")
        print(f"   explanation: {item.get('explanation', '')}")
    total = len(asked(file))
    print(f"{total} question(s) checked, {differ} differ, {missing} without a second answer")
    return 1 if differ or missing else 0


def main(arguments: list[str]) -> int:
    if len(arguments) == 2 and arguments[0] == "blind":
        return blind(Path(arguments[1]))
    if len(arguments) == 3 and arguments[0] == "compare":
        return compare(Path(arguments[1]), Path(arguments[2]))
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main(sys.argv[1:]))
