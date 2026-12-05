/**
 * Question text with formulas. Anything between two dollar signs is LaTeX and
 * is drawn by KaTeX; the rest is plain text. KaTeX is a large library, so it is
 * fetched only when a formula first appears, and until it arrives the formula
 * shows as its source.
 */

import { useEffect, useSyncExternalStore } from "react";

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

export function Rich({ text }: { text: string }) {
  const hasFormula = text.includes("$");
  const ready = useSyncExternalStore(subscribe, () => katex);
  useEffect(() => {
    if (hasFormula) void loadKatex();
  }, [hasFormula]);

  if (!hasFormula) return <>{text}</>;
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
