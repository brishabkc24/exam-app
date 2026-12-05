/** What a part of a screen shows while it loads, when it fails and when there is nothing in it. */

import type { ReactNode } from "react";

import type { Loaded } from "../lib/hooks";

/** Grey lines in the shape of the rows that are coming. */
export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton__row" />
      ))}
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
    <div className="note">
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
  children,
}: {
  from: Loaded<T>;
  rows?: number;
  children: (data: T) => ReactNode;
}) {
  if (from.data !== undefined) return <>{children(from.data)}</>;
  if (from.error) return <ErrorNote message={from.error} onRetry={from.reload} />;
  return <Skeleton rows={rows} />;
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
