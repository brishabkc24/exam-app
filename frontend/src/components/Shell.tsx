/**
 * The frame around the browsing screens: the name at the top and the four
 * places to go. On a phone those sit in a bar at the bottom, under the thumb;
 * on a wide screen they move up beside the name. Practice and tests leave the
 * frame, so nothing competes with the question.
 */

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { APP_NAME } from "../lib/brand";
import { useSession } from "../lib/hooks";
import { ChartIcon, CrossIcon, HomeIcon, PersonIcon, SaveIcon } from "./Icons";
import { Mark } from "./Motion";
import { Bar, ErrorNote } from "./States";

const PLACES: { to: string; label: string; icon: ReactNode }[] = [
  { to: "/", label: "Home", icon: <HomeIcon /> },
  { to: "/progress", label: "Progress", icon: <ChartIcon /> },
  { to: "/saved", label: "Saved", icon: <SaveIcon /> },
  { to: "/account", label: "Account", icon: <PersonIcon /> },
];

/** Which of the four places an address belongs to; the admin page belongs to none. */
function placeOf(pathname: string): number | null {
  const first = pathname.split("/")[1] ?? "";
  if (first === "progress") return 1;
  if (first === "saved") return 2;
  if (first === "account") return 3;
  if (first === "admin") return null;
  return 0;
}

/** True once the page has moved off its top, so the bar can draw its rule. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 4);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  return scrolled;
}

/**
 * Keeps every row of tabs inside the page told where its current tab sits
 * (--tab-x and --tab-w), so its marker can slide there. Tabs come late, after
 * their data, and change on a click, so the page is watched for both.
 */
function useTabMarkers(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const main = root.current;
    if (!main) return;
    let timer = 0;
    const measure = () => {
      timer = 0;
      main.querySelectorAll<HTMLElement>("nav.tabs").forEach((tabs) => {
        const current = tabs.querySelector<HTMLElement>('a[aria-current="page"]');
        if (current) {
          tabs.style.setProperty("--tab-x", `${current.offsetLeft}px`);
          tabs.style.setProperty("--tab-w", `${current.offsetWidth}px`);
        } else {
          tabs.style.removeProperty("--tab-x");
          tabs.style.removeProperty("--tab-w");
        }
      });
    };
    // A timer rather than an animation frame: a hidden window draws no frames.
    const soon = () => {
      if (!timer) timer = window.setTimeout(measure, 0);
    };
    const watcher = new MutationObserver(soon);
    watcher.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    window.addEventListener("resize", soon);
    let live = true;
    document.fonts?.ready.then(() => {
      if (live) soon();
    });
    soon();
    return () => {
      live = false;
      watcher.disconnect();
      window.removeEventListener("resize", soon);
      if (timer) window.clearTimeout(timer);
    };
  }, [root]);
}

function Places({ where, at }: { where: "top" | "bottom"; at: number | null }) {
  return (
    <nav
      className={`places places--${where}`}
      aria-label="Main"
      data-none={at === null ? "" : undefined}
      style={{ "--at": at ?? 0 } as CSSProperties}
    >
      {PLACES.map((place) => (
        <NavLink key={place.to} to={place.to} end={place.to === "/"} className="places__link">
          {where === "bottom" ? place.icon : null}
          <span>{place.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function Shell() {
  const session = useSession();
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const main = useRef<HTMLElement>(null);
  useTabMarkers(main);
  const at = placeOf(pathname);
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top" data-scrolled={scrolled ? "" : undefined}>
        <div className="container top__row">
          <Link className="wordmark" to="/" aria-label={`${APP_NAME}, home`}>
            <Mark />
            <span className="grad">{APP_NAME}</span>
          </Link>
          <Places where="top" at={at} />
        </div>
      </header>
      <main ref={main} id="main" className="container page">
        {/* A new address remounts this block, so each screen rises into place. */}
        <div key={pathname} className="page-enter">
          {session.error && !session.user ? <ErrorNote message={session.error} onRetry={session.refresh} /> : <Outlet />}
        </div>
      </main>
      <Places where="bottom" at={at} />
    </div>
  );
}

export type Pip = "right" | "wrong" | "skipped" | "now" | "todo";

/**
 * The frame of a focused screen (practice, a test, cards): a way out, the title, and room
 * for a count or a clock. The rule under it fills with ink as the work gets done.
 */
export function FocusBar({
  back,
  title,
  part = 1,
  whole = 1,
  pips,
  children,
}: {
  back: string;
  title: string;
  part?: number;
  whole?: number;
  /** One mark a question, in place of the bar, for a short set where each answer can be shown. */
  pips?: Pip[];
  children?: ReactNode;
}) {
  return (
    <header className="focusbar">
      <div className="container container--read focusbar__row">
        <Link className="iconbtn" to={back} aria-label="Leave">
          <CrossIcon />
        </Link>
        <h1 className="focusbar__title">{title}</h1>
        <div className="focusbar__side">{children}</div>
      </div>
      {pips ? (
        <ol className="pips container container--read" aria-hidden="true">
          {pips.map((state, index) => (
            <li key={index} className={`pip is-${state}`} />
          ))}
        </ol>
      ) : (
        <Bar part={part} whole={whole} />
      )}
    </header>
  );
}
