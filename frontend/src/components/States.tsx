/** What a part of a screen shows while it loads, when it fails and when there is nothing in it. */

import type { ReactNode } from "react";

import type { Loaded } from "../lib/hooks";

/** The outline a loading screen takes, so what arrives lands where the grey already was. */
export type Shape = "rows" | "home" | "question" | "tiles" | "result";

const times = (count: number, name: string) => Array.from({ length: count }, (_, index) => <div key={index} className={name} />);

/** Grey shapes in the outline of what is coming. */
export function Skeleton({ rows = 4, shape = "rows" }: { rows?: number; shape?: Shape }) {
  return (
    <div className={`skeleton skeleton--${shape}`} role="status" aria-label="Loading">
      {shape === "home" && (
        <>
          <div className="skeleton__block skeleton__block--hero" />
          <div className="skeleton__grid">{times(4, "skeleton__block skeleton__block--card")}</div>
        </>
      )}
      {shape === "question" && (
        <>
          <div className="skeleton__line skeleton__line--short" />
          <div className="skeleton__line" />
          <div className="skeleton__line skeleton__line--mid" />
          {times(4, "skeleton__row")}
        </>
      )}
      {shape === "tiles" && (
        <>
          <div className="skeleton__grid skeleton__grid--tiles">{times(3, "skeleton__block skeleton__block--tile")}</div>
          {times(rows, "skeleton__row")}
        </>
      )}
      {shape === "result" && (
        <>
          <div className="skeleton__block skeleton__block--result" />
          {times(rows, "skeleton__row")}
        </>
      )}
      {shape === "rows" && times(rows, "skeleton__row")}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="note note--error" role="alert">
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn--quiet" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="note note--empty">
      <span className="note__art" aria-hidden="true">
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
          <path className="note__page" d="M9 5h11l6 6v16a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
          <path d="M20 5v6h6" />
          <path className="note__line" d="M12 17h10M12 22h6" />
        </svg>
        <i className="note__spark note__spark--1" />
        <i className="note__spark note__spark--2" />
      </span>
      <p className="note__title">{title}</p>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** Loading, then an error with a way to retry, then the thing itself. */
export function Load<T>({
  from,
  rows,
  shape,
  children,
}: {
  from: Loaded<T>;
  rows?: number;
  shape?: Shape;
  children: (data: T) => ReactNode;
}) {
  if (from.data !== undefined) return <>{children(from.data)}</>;
  if (from.error) return <ErrorNote message={from.error} onRetry={from.reload} />;
  return <Skeleton rows={rows} shape={shape} />;
}

/** A thin bar: how much of something is done. The number beside it says the same in words. */
export function Bar({ part, whole, tone = "ink" }: { part: number; whole: number; tone?: "ink" | "accent" }) {
  const share = whole > 0 ? Math.min(1, part / whole) : 0;
  return (
    <span className={`bar bar--${tone}`} aria-hidden="true">
      <span className="bar__fill" style={{ transform: `scaleX(${share})` }} />
    </span>
  );
}
