/**
 * The account. A guest sees why an account is worth having and the two forms;
 * someone signed in sees their details and a way out.
 */

import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Skeleton } from "../components/States";
import { api, logIn, logOut, messageOf, signUp } from "../lib/api";
import { APP_NAME } from "../lib/brand";
import { useCatalog, useInstallPrompt, useSession, useTitle } from "../lib/hooks";
import type { User } from "../lib/types";

export function Account() {
  const { user } = useSession();
  useTitle("Account");
  if (!user) return <Skeleton rows={4} />;
  return user.guest ? <GuestAccount /> : <MemberAccount user={user} />;
}

function InstallRow() {
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;
  return (
    <section className="opens">
      <h2>Put {APP_NAME} on your home screen</h2>
      <p>It opens like any other app, without the browser around it.</p>
      <div className="head__actions">
        <button type="button" className="btn btn--quiet" onClick={() => void install()}>
          Install the app
        </button>
      </div>
    </section>
  );
}

function GuestAccount() {
  const { setUser } = useSession();
  const [search] = useSearchParams();
  const mode = search.get("have") === "account" ? "login" : "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      setUser(mode === "signup" ? await signUp(name, email, password) : await logIn(email, password));
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  };

  return (
    <>
      <header className="head">
        <h1>Account</h1>
        <p className="lead">
          You are using {APP_NAME} as a guest on this device. An account keeps your progress when you change phone.
        </p>
      </header>
      <nav className="tabs" aria-label="Sign up or log in">
        <Link to="?" replace aria-current={mode === "signup" ? "page" : undefined}>
          Sign up
        </Link>
        <Link to="?have=account" replace aria-current={mode === "login" ? "page" : undefined}>
          Log in
        </Link>
      </nav>
      <section className="account" aria-label={mode === "signup" ? "Sign up" : "Log in"}>
        <form key={mode} className="form account__form" onSubmit={(event) => void submit(event)} noValidate>
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input className="input" id="name" name="name" type="text" autoComplete="name" maxLength={60} required value={name} onChange={(event) => setName(event.target.value)} />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input className="input" id="email" name="email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              className="input"
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={8}
              required
              aria-describedby="account-help"
              aria-invalid={error ? "true" : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <p className={error ? "help help--error" : "help"} id="account-help" role={error ? "alert" : undefined}>
              {error ?? (mode === "signup" ? "Eight characters or more." : "")}
            </p>
          </div>
          <div>
            <button type="submit" className="btn btn--block" disabled={busy} aria-busy={busy}>
              {mode === "signup" ? "Create my account" : "Log in"}
            </button>
          </div>
        </form>
      </section>
      <InstallRow />
    </>
  );
}

function MemberAccount({ user }: { user: User }) {
  const { setUser, refresh } = useSession();
  const catalog = useCatalog();
  const [name, setName] = useState(user.name);
  const [track, setTrack] = useState(user.track ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean }>();

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNote(undefined);
    try {
      const changed = await api<{ user: User }>("PATCH", "/api/me", track ? { name, track } : { name });
      setUser(changed.user);
      setNote({ text: "Saved.", error: false });
    } catch (problem) {
      setNote({ text: messageOf(problem), error: true });
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    await logOut().catch(() => undefined);
    refresh(); // the app carries on as a new guest
    setBusy(false);
  };

  return (
    <>
      <header className="head account__who">
        <span className="account__avatar" aria-hidden="true">
          {(user.name.trim()[0] ?? "?").toUpperCase()}
        </span>
        <div>
          <h1>{user.name}</h1>
          <p className="lead">{user.email}</p>
        </div>
      </header>
      <section className="account" aria-label="Your details">
        <form className="form account__form" onSubmit={(event) => void save(event)} noValidate>
          <div className="field">
            <label htmlFor="name">Your name</label>
            <input className="input" id="name" name="name" type="text" autoComplete="name" maxLength={60} required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="track">Your exam</label>
            <select className="input" id="track" name="track" value={track} onChange={(event) => setTrack(event.target.value)}>
              {!track && <option value="">Not chosen yet</option>}
              {(catalog.data?.tracks ?? []).map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
            <p className={note?.error ? "help help--error" : "help"} role="status">
              {note?.text ?? ""}
            </p>
          </div>
          <div>
            <button type="submit" className="btn" disabled={busy} aria-busy={busy}>
              Save changes
            </button>
          </div>
        </form>
      </section>
      <InstallRow />
      <section className="opens account__leave">
        <h2>Log out</h2>
        <p>Your progress stays with your account. This device goes back to being a guest.</p>
        <div className="head__actions">
          <button type="button" className="btn btn--quiet" onClick={() => void leave()} disabled={busy}>
            Log out
          </button>
        </div>
      </section>
    </>
  );
}
