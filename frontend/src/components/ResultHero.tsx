/**
 * The top of a result: a ring that fills to the score, a word of praise that
 * rises in, and a short tally under it. A good result wears a slow halo of
 * rays and a few sparks around the ring.
 * Used after a practice set, a deck of cards and a mock test.
 */

import type { CSSProperties, ReactNode } from "react";

import { Ring, Words } from "./Motion";

export type Tally = { label: string; value: ReactNode; tone?: "right" | "wrong" | "plain" };

/** Where the sparks sit around the ring, as a share of the stage across and down, and how big each is. */
const SPARKS: [number, number, number][] = [
  [4, 22, 10],
  [92, 12, 8],
  [100, 70, 12],
  [-2, 80, 7],
  [70, -4, 6],
  [24, 102, 9],
];

export function ResultHero({
  share,
  figure,
  of,
  praise,
  detail,
  tally,
  win = false,
}: {
  /** How full the ring is, from 0 to 1. */
  share: number;
  /** The big figure inside the ring. */
  figure: ReactNode;
  /** The small line under the figure, such as "of 10". */
  of: string;
  praise: string;
  detail?: ReactNode;
  tally?: Tally[];
  /** A result worth celebrating. */
  win?: boolean;
}) {
  return (
    <section className={win ? "result result--win" : "result"}>
      <div className="result__stage">
        <span className="result__halo" aria-hidden="true" />
        {win &&
          SPARKS.map(([x, y, size], index) => (
            <span
              key={index}
              className="result__spark"
              aria-hidden="true"
              style={{ "--x": `${x}%`, "--y": `${y}%`, "--size": `${size}px`, "--i": index } as CSSProperties}
            />
          ))}
        <Ring share={share} size={168} stroke={14}>
          <span className="result__figure">{figure}</span>
          <small>{of}</small>
        </Ring>
      </div>
      <p className="result__praise">
        <Words text={praise} />
      </p>
      {detail && <p className="result__detail">{detail}</p>}
      {tally && tally.length > 0 && (
        <dl className="result__tally">
          {tally.map((item, index) => (
            <div key={item.label} className={`result__tile is-${item.tone ?? "plain"}`} style={{ "--i": index } as CSSProperties}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
