# Seed question format

Every file in `backend/seed/questions/` is one JSON array of question objects,
saved as UTF-8 without a BOM. The file name starts with the track slug: `ioe.json`
for the first batch, and `ioe.<anything>.json` (for example `ioe.physics-2.json`)
for a later one. A file named for two exams, such as `cee+ioe.physics-1.json`,
is loaded into both, which suits subjects two exams share. The server loads
every file at startup and adds any question it has not seen before.

## A multiple-choice question

```json
{
  "subject": "mathematics",
  "topic": "Calculus",
  "kind": "mcq",
  "lang": "en",
  "difficulty": 2,
  "text": "If $f(x) = x^3 - 3x$, then $f'(2)$ equals",
  "options": ["3", "6", "9", "12"],
  "answer": 2,
  "explanation": "$f'(x) = 3x^2 - 3$, so $f'(2) = 12 - 3 = 9$."
}
```

- `subject`: one of the subject slugs listed for the track in `catalog.json`.
- `topic`: a short Title Case topic name. Reuse the same spelling for the same topic.
- `kind`: `"mcq"`.
- `lang`: `"en"` for English, `"ne"` for Nepali (Devanagari).
- `difficulty`: 1 (recall), 2 (standard), 3 (hard or multi-step).
- `options`: exactly four strings, all different, without "A)" style prefixes.
  No "All of the above", "None of the above" or "Both A and B".
- `answer`: the zero-based index (0 to 3) of the one correct option.
- `explanation`: one to three sentences saying why that option is right. Show the
  working for anything calculated.

## A question-and-answer card (interview track only)

```json
{
  "subject": "hr",
  "topic": "Self Introduction",
  "kind": "qa",
  "lang": "en",
  "difficulty": 1,
  "text": "Tell me about yourself.",
  "options": [],
  "answer": null,
  "explanation": "A model answer of three to six sentences."
}
```

## Maths and formulas

Inline LaTeX goes between single dollar signs and is drawn by KaTeX:
`"$\frac{1}{2}mv^2$"`. In JSON every backslash is doubled. Use LaTeX only where
it is needed (fractions, roots, powers, subscripts, integrals, Greek letters,
chemical formulas such as `$\mathrm{H_2SO_4}$`). Do not use `\ce{}`, display
maths (`$$`), or environments. Never use a dollar sign for money; write "Rs.".

## Drawings

A question may carry a line drawing, written inside its `text` (never in an
option). The website draws it under the wording:

```
"text": "How many triangles are there in the figure? [[fig 200 160: P 100 20 20 140 180 140; L 100 20 100 140]]"
```

`[[fig W H: ...]]` gives the board's width and height, then the strokes, parted
by semicolons. x runs right and y runs down. Use whole numbers.

| Stroke | Meaning |
| --- | --- |
| `L x1 y1 x2 y2` | a straight line |
| `P x1 y1 x2 y2 x3 y3 ...` | a closed shape through its corners |
| `R x y w h` | a rectangle from its top-left corner |
| `C cx cy r` | a circle |
| `D x y` | a dot |
| `T x y label` | a short label: letters, digits, spaces, `+ - '` only |

A board of about 200 by 200 with at most 80 strokes reads well on a phone. Keep
lines at least 12 units apart so they can be told apart, and keep labels clear
of the lines.

Counting questions ("How many triangles / squares / rectangles / straight lines
are there in the figure?") are recounted by `check_figures.py`. It counts every
shape whose sides lie along drawn lines, large and small, and "rectangles"
include squares, as on a real paper. Build each drawing in Python, count it with
the functions in `backend/tools/figure_count.py`, and take the right option from
that count: never count by eye.

## Rules for writing questions

1. Write original questions. Do not copy wording from past papers, books or sites.
2. Use only facts that are certain and do not change. No current affairs, no
   current office holders, no populations, rankings or records that go out of date.
3. Exactly one option is correct, and the wrong ones are believable.
4. Spread the correct option evenly over the four positions.
5. Solve every calculated question in full, then confirm it a second way
   (another method, or a short Python check) before writing the answer.
6. Each question stands alone: no reference to another question, and no picture
   other than a drawing written into the text (see Drawings below).

## Checking a batch

Three checks must pass before a file is added:

```
python backend/tools/check_bank.py backend/seed/questions/<file>.json
node frontend/scripts/check-formulas.mjs backend/seed/questions/<file>.json
python backend/tools/check_figures.py backend/seed/questions/<file>.json
```

The first applies the server's own checks, counts the questions by subject, topic
and difficulty, shows where the right answers sit, and looks for repeats across
the whole bank. The second makes sure every formula can be drawn. The third
recounts every counting question that has a drawing. Run any of them without a
file name to check the whole bank.

A batch is then answered a second time by someone who has not seen the answers:
`python backend/tools/double_check.py blind <file>` prints the questions without
them, and `double_check.py compare <file> <answers>` lists where the second
answer differs from the marked one. Every difference is read and settled.
