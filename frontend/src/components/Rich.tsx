/**
 * Question text with formulas and drawings. Anything between two dollar signs
 * is LaTeX and is drawn by KaTeX; a `[[fig W H: ...]]` block is a line drawing
 * (see backend/app/figures.py for how one is written); the rest is plain text.
 * KaTeX is a large library, so it is fetched only when a formula first appears,
 * and until it arrives the formula shows as its source.
 */

import { Fragment, useEffect, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

type Katex = { renderToString: (tex: string, options: { throwOnError: boolean }) => string };

let katex: Katex | null = null;
let fetching: Promise<void> | null = null;
const waiting = new Set<() => void>();

export function loadKatex(): Promise<void> {
  fetching ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(
    ([module]) => {
      katex = module.default;
      waiting.forEach((tell) => tell());
    },
    () => {
      fetching = null; // offline: try again at the next formula
    },
  );
  return fetching;
}

function subscribe(tell: () => void): () => void {
  waiting.add(tell);
  return () => waiting.delete(tell);
}

const FIGURE = /\[\[fig\s+([^\]:]*):([^\]]*)\]\]/;

/** The text with each drawing replaced by a word, for lists where a drawing would not fit. */
export function withoutFigures(text: string): string {
  return text.replace(new RegExp(FIGURE, "g"), "(figure)");
}

/** One drawing: straight lines, shapes, circles, dots and short labels on a small board. */
function Figure({ size, body }: { size: string; body: string }) {
  const [width, height] = size.trim().split(/\s+/).map(Number);
  if (!(width > 0 && height > 0)) return null;
  const marks: ReactNode[] = [];
  body.split(";").forEach((stroke, index) => {
    const [kind, ...words] = stroke.trim().split(/\s+/);
    const n = words.map(Number);
    if (kind === "L" && n.length === 4) {
      marks.push(<line key={index} x1={n[0]} y1={n[1]} x2={n[2]} y2={n[3]} />);
    } else if (kind === "P" && n.length >= 6) {
      const points = n.reduce<string[]>((all, value, at) => (at % 2 ? [...all.slice(0, -1), `${all[all.length - 1]},${value}`] : [...all, String(value)]), []);
      marks.push(<polygon key={index} points={points.join(" ")} />);
    } else if (kind === "R" && n.length === 4) {
      marks.push(<rect key={index} x={n[0]} y={n[1]} width={n[2]} height={n[3]} />);
    } else if (kind === "C" && n.length === 3) {
      marks.push(<circle key={index} cx={n[0]} cy={n[1]} r={n[2]} />);
    } else if (kind === "D" && n.length === 2) {
      marks.push(<circle key={index} className="figure__dot" cx={n[0]} cy={n[1]} r={Math.max(width, height) / 70} />);
    } else if (kind === "T" && words.length >= 3) {
      marks.push(
        <text key={index} x={n[0]} y={n[1]} fontSize={Math.max(width, height) / 14}>
          {words.slice(2).join(" ")}
        </text>,
      );
    }
  });
  const pad = Math.max(width, height) / 25;
  return (
    <svg
      className="figure"
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`}
      style={{ aspectRatio: `${width + 2 * pad} / ${height + 2 * pad}` }}
      role="img"
      aria-label="Figure for this question"
    >
      {marks}
    </svg>
  );
}

function Formulas({ text, ready }: { text: string; ready: Katex | null }) {
  if (!text.includes("$")) return <>{text}</>;
  return (
    <>
      {text.split("$").map((part, index) =>
        index % 2 === 0 ? (
          part
        ) : ready ? (
          <span key={index} dangerouslySetInnerHTML={{ __html: ready.renderToString(part, { throwOnError: false }) }} />
        ) : (
          <span key={index} className="formula-source">
            {part}
          </span>
        ),
      )}
    </>
  );
}

export function Rich({ text }: { text: string }) {
  const hasFormula = text.includes("$");
  const ready = useSyncExternalStore(subscribe, () => katex);
  useEffect(() => {
    if (hasFormula) void loadKatex();
  }, [hasFormula]);

  if (!text.includes("[[fig")) return <Formulas text={text} ready={ready} />;
  // Splitting on a pattern with two groups gives: words, size, strokes, words, size, strokes, words...
  const pieces = text.split(FIGURE);
  return (
    <>
      {pieces.map((piece, index) =>
        index % 3 === 0 ? (
          <Formulas key={index} text={piece} ready={ready} />
        ) : index % 3 === 1 ? (
          <Figure key={index} size={piece} body={pieces[index + 1] ?? ""} />
        ) : (
          <Fragment key={index} />
        ),
      )}
    </>
  );
}
