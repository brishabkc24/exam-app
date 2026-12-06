/**
 * The frame around the browsing screens: the name at the top and the four
 * places to go. On a phone those sit in a bar at the bottom, under the thumb;
 * on a wide screen they move up beside the name. Practice and tests leave the
 * frame, so nothing competes with the question.
 */

import type { ReactNode } from "react";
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

export function Shell() {
  const session = useSession();
  const { pathname } = useLocation();
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="container top__row">
          <Link className="wordmark" to="/" aria-label={`${APP_NAME}, home`}>
            <Mark />
            <span className="grad">{APP_NAME}</span>
          </Link>
          <nav className="places places--top" aria-label="Main">
            {PLACES.map((place) => (
              <NavLink key={place.to} to={place.to} end={place.to === "/"} className="places__link">
                {place.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" className="container page">
        {/* A new address remounts this block, so each screen rises into place. */}
        <div key={pathname} className="page-enter">
          {session.error && !session.user ? <ErrorNote message={session.error} onRetry={session.refresh} /> : <Outlet />}
        </div>
      </main>
      <nav className="places places--bottom" aria-label="Main">
        {PLACES.map((place) => (
          <NavLink key={place.to} to={place.to} end={place.to === "/"} className="places__link">
            {place.icon}
            <span>{place.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/**
 * The frame of a focused screen (practice, a test, cards): a way out, the title, and room
 * for a count or a clock. The rule under it fills with ink as the work gets done.
 */
export function FocusBar({
  back,
  title,
  part = 1,
  whole = 1,
  children,
}: {
  back: string;
  title: string;
  part?: number;
  whole?: number;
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
      <Bar part={part} whole={whole} />
    </header>
  );
}
