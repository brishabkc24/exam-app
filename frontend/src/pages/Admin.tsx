/**
 * The admin page: the numbers, the question bank, and two ways to add to it
 * (one question in a form, or many pasted in the format of the seed files).
 * It exists only when the server has an admin password set.
 */

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { withoutFigures } from "../components/Rich";
import { Empty, ErrorNote, Load } from "../components/States";
import { admin, adminLogIn, adminLogOut, adminSignedIn, adminStatus, messageOf } from "../lib/api";
import { LETTERS, plural } from "../lib/format";
import { useLoad, useTitle } from "../lib/hooks";
import type { AdminOverview, AdminQuestion } from "../lib/types";

type TrackInfo = AdminOverview["tracks"][number];
const VIEWS = [
  { key: "overview", label: "Overview" },
  { key: "questions", label: "Questions" },
  { key: "add", label: "Add one" },
  { key: "import", label: "Add many" },
];

export function Admin() {
  const status = useLoad(adminStatus, []);
  const [signedIn, setSignedIn] = useState(adminSignedIn());
  useTitle("Admin");
  return (
    <>
      <header className="head">
        <h1>Admin</h1>
      </header>
      <Load from={status} rows={3}>
        {({ enabled }) =>
          !enabled ? (
            <Empty title="The admin page is switched off.">
              Set EXAMAPP_ADMIN_PASSWORD on the server to twelve characters or more, then restart it.
            </Empty>
          ) : signedIn ? (
            <Desk onSignedOut={() => setSignedIn(false)} />
          ) : (
            <SignIn onSignedIn={() => setSignedIn(true)} />
          )
        }
      </Load>
    </>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await adminLogIn(password);
      onSignedIn();
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  };
  return (
    <form className="form admin-card" onSubmit={(event) => void submit(event)} noValidate>
      <div className="field">
        <label htmlFor="admin-password">Admin password</label>
        <input
          className="input"
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-describedby="admin-help"
          aria-invalid={error ? "true" : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <p className={error ? "help help--error" : "help"} id="admin-help" role={error ? "alert" : undefined}>
          {error ?? ""}
        </p>
      </div>
      <div>
        <button type="submit" className="btn" disabled={busy} aria-busy={busy}>
          Sign in
        </button>
      </div>
    </form>
  );
}

function Desk({ onSignedOut }: { onSignedOut: () => void }) {
  const [search] = useSearchParams();
  const view = VIEWS.some((item) => item.key === search.get("view")) ? (search.get("view") as string) : "overview";
  const overview = useLoad(() => admin<AdminOverview>("GET", "/overview"), [view === "overview"]);

  useEffect(() => {
    if (overview.error && !adminSignedIn()) onSignedOut(); // the pass ran out
  }, [overview.error, onSignedOut]);

  return (
    <>
      <nav className="tabs" aria-label="Admin sections">
        {VIEWS.map((item) => (
          <Link key={item.key} to={item.key === "overview" ? "?" : `?view=${item.key}`} aria-current={view === item.key ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </nav>
      <Load from={overview} rows={5}>
        {(data) =>
          view === "questions" ? (
            <Questions tracks={data.tracks} />
          ) : view === "add" ? (
            <QuestionForm tracks={data.tracks} />
          ) : view === "import" ? (
            <Import tracks={data.tracks} />
          ) : (
            <Overview data={data} />
          )
        }
      </Load>
      <section className="opens">
        <div className="head__actions">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => {
              adminLogOut();
              onSignedOut();
            }}
          >
            Sign out of admin
          </button>
        </div>
      </section>
    </>
  );
}

function Overview({ data }: { data: AdminOverview }) {
  return (
    <>
      <dl className="stats stats--four">
        <div>
          <dt>People</dt>
          <dd>{data.people.total}</dd>
        </div>
        <div>
          <dt>With an account</dt>
          <dd>{data.people.accounts}</dd>
        </div>
        <div>
          <dt>Here in the last day</dt>
          <dd>{data.people.active_today}</dd>
        </div>
        <div>
          <dt>Answers given</dt>
          <dd>{data.answers}</dd>
        </div>
      </dl>
      {data.tracks.map((track) => (
        <section className="opens" key={track.slug}>
          <h2>{track.name}</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th className="num">Questions</th>
                  <th className="num">Cards</th>
                  <th className="num">Hidden</th>
                </tr>
              </thead>
              <tbody>
                {track.subjects.map((subject) => (
                  <tr key={subject.slug}>
                    <td className="table__main">{subject.name}</td>
                    <td className="num">{subject.mcq}</td>
                    <td className="num">{subject.qa}</td>
                    <td className="num">{subject.hidden}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="rows">
            {track.tests.map((test) => (
              <li key={test.slug}>
                <div className="row">
                  <span className="row__title row__title--small">{test.name}</span>
                  <span className="row__text">
                    {test.ready
                      ? "Open to students."
                      : `Hidden from students until there are enough questions: ${test.short
                          .map((gap) => `${gap.subject} has ${gap.have} of ${gap.need}`)
                          .join(", ")}.`}
                  </span>
                  <span className="row__side">{test.ready ? "Ready" : "Short"}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function TrackSelect({ tracks, value, onChange }: { tracks: TrackInfo[]; value: string; onChange: (slug: string) => void }) {
  return (
    <div className="field">
      <label htmlFor="admin-track">Exam</label>
      <select className="input" id="admin-track" name="track" value={value} onChange={(event) => onChange(event.target.value)}>
        {tracks.map((track) => (
          <option key={track.slug} value={track.slug}>
            {track.name}
          </option>
        ))}
      </select>
    </div>
  );
}

function Questions({ tracks }: { tracks: TrackInfo[] }) {
  const [search, setSearch] = useSearchParams();
  const track = tracks.find((item) => item.slug === search.get("track")) ?? tracks[0];
  const subject = search.get("subject") ?? "";
  const show = search.get("show") ?? "live";
  const q = search.get("q") ?? "";
  const page = Number(search.get("page") ?? "1") || 1;
  const [typed, setTyped] = useState(q);
  const [editing, setEditing] = useState<AdminQuestion>();
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string>();

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!("page" in changes)) next.delete("page");
    setSearch(next, { replace: true });
  };

  const list = useLoad(() => {
    const query = new URLSearchParams({ track: track.slug, show, page: String(page) });
    if (subject) query.set("subject", subject);
    if (q) query.set("q", q);
    return admin<{ total: number; page: number; pages: number; questions: AdminQuestion[] }>("GET", `/questions?${query}`);
  }, [track.slug, subject, show, q, page, round]);

  const flip = async (question: AdminQuestion) => {
    setError(undefined);
    try {
      await admin(question.active ? "DELETE" : "POST", question.active ? `/questions/${question.id}` : `/questions/${question.id}/restore`);
      setRound((n) => n + 1);
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  if (editing) {
    return (
      <QuestionForm
        tracks={tracks}
        fixedTrack={track.slug}
        question={editing}
        onDone={() => {
          setEditing(undefined);
          setRound((n) => n + 1);
        }}
      />
    );
  }

  return (
    <>
      <form
        className="inline opens admin-card"
        onSubmit={(event) => {
          event.preventDefault();
          set({ q: typed.trim() });
        }}
      >
        <TrackSelect tracks={tracks} value={track.slug} onChange={(slug) => set({ track: slug, subject: "" })} />
        <div className="field">
          <label htmlFor="admin-subject">Subject</label>
          <select className="input" id="admin-subject" name="subject" value={subject} onChange={(event) => set({ subject: event.target.value })}>
            <option value="">All subjects</option>
            {track.subjects.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-show">Show</label>
          <select className="input" id="admin-show" name="show" value={show} onChange={(event) => set({ show: event.target.value })}>
            <option value="live">Live</option>
            <option value="hidden">Hidden</option>
            <option value="all">Both</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-q">Words in the question</label>
          <input className="input" id="admin-q" name="q" type="search" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </div>
        <button type="submit" className="btn btn--quiet">
          Search
        </button>
      </form>
      {error && <ErrorNote message={error} />}
      <Load from={list} rows={6}>
        {(data) =>
          data.questions.length ? (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Question</th>
                      <th>Subject</th>
                      <th>Answer</th>
                      <th>Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.questions.map((question) => (
                      <tr key={question.id}>
                        <td className="table__main" lang={question.lang === "ne" ? "ne" : undefined}>
                          <span className="clip">{withoutFigures(question.text)}</span>
                        </td>
                        <td>
                          {track.subjects.find((item) => item.slug === question.subject)?.name ?? question.subject}
                          {!question.active && (
                            <>
                              <br />
                              <small className="muted">Hidden</small>
                            </>
                          )}
                        </td>
                        <td>{question.kind === "mcq" && question.answer !== null ? LETTERS[question.answer] : "Card"}</td>
                        <td>
                          <span className="inline">
                            <button type="button" className="linkbtn" onClick={() => setEditing(question)}>
                              Edit
                            </button>
                            <button type="button" className="linkbtn" onClick={() => void flip(question)}>
                              {question.active ? "Hide" : "Bring back"}
                            </button>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pager">
                <button type="button" className="btn btn--quiet btn--small" disabled={data.page <= 1} onClick={() => set({ page: String(data.page - 1) })}>
                  Previous
                </button>
                <small>
                  Page {data.page} of {data.pages}, {plural(data.total, "question")}
                </small>
                <button type="button" className="btn btn--quiet btn--small" disabled={data.page >= data.pages} onClick={() => set({ page: String(data.page + 1) })}>
                  Next
                </button>
              </div>
            </>
          ) : (
            <Empty title="No questions match.">Change the exam, the subject or the words you searched for.</Empty>
          )
        }
      </Load>
    </>
  );
}

type FormProps = { tracks: TrackInfo[]; fixedTrack?: string; question?: AdminQuestion; onDone?: () => void };

function QuestionForm({ tracks, fixedTrack, question, onDone }: FormProps) {
  const [trackSlug, setTrackSlug] = useState(fixedTrack ?? tracks[0]?.slug ?? "");
  const track = tracks.find((item) => item.slug === trackSlug) ?? tracks[0];
  const [subject, setSubject] = useState(question?.subject ?? track?.subjects[0]?.slug ?? "");
  const [kind, setKind] = useState<"mcq" | "qa">(question?.kind ?? "mcq");
  const [lang, setLang] = useState<"en" | "ne">(question?.lang ?? "en");
  const [difficulty, setDifficulty] = useState(question?.difficulty ?? 2);
  const [topic, setTopic] = useState(question?.topic ?? "");
  const [text, setText] = useState(question?.text ?? "");
  const [options, setOptions] = useState<string[]>(question?.options.length === 4 ? question.options : ["", "", "", ""]);
  const [answer, setAnswer] = useState(question?.answer ?? 0);
  const [explanation, setExplanation] = useState(question?.explanation ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean }>();

  useEffect(() => {
    if (track && !track.subjects.some((item) => item.slug === subject)) setSubject(track.subjects[0]?.slug ?? "");
  }, [track, subject]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNote(undefined);
    const body = {
      track: trackSlug,
      question: {
        subject,
        topic,
        kind,
        lang,
        difficulty,
        text,
        options: kind === "mcq" ? options : [],
        answer: kind === "mcq" ? answer : null,
        explanation,
      },
    };
    try {
      if (question) {
        await admin("PUT", `/questions/${question.id}`, body);
        onDone?.();
        return;
      }
      await admin("POST", "/questions", body);
      setNote({ text: "Added. The form is ready for the next one.", error: false });
      setText("");
      setOptions(["", "", "", ""]);
      setExplanation("");
    } catch (problem) {
      setNote({ text: messageOf(problem), error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-form admin-card opens" onSubmit={(event) => void submit(event)} noValidate>
      <h2>{question ? "Edit the question" : "Add one question"}</h2>
      <div className="pair">
        {fixedTrack ? null : <TrackSelect tracks={tracks} value={trackSlug} onChange={setTrackSlug} />}
        <div className="field">
          <label htmlFor="q-subject">Subject</label>
          <select className="input" id="q-subject" name="subject" value={subject} onChange={(event) => setSubject(event.target.value)}>
            {(track?.subjects ?? []).map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="pair">
        <div className="field">
          <label htmlFor="q-kind">Kind</label>
          <select className="input" id="q-kind" name="kind" value={kind} onChange={(event) => setKind(event.target.value as "mcq" | "qa")}>
            <option value="mcq">Multiple choice</option>
            <option value="qa">Interview card</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="q-lang">Language</label>
          <select className="input" id="q-lang" name="lang" value={lang} onChange={(event) => setLang(event.target.value as "en" | "ne")}>
            <option value="en">English</option>
            <option value="ne">Nepali</option>
          </select>
        </div>
      </div>
      <div className="pair">
        <div className="field">
          <label htmlFor="q-topic">Topic</label>
          <input className="input" id="q-topic" name="topic" type="text" autoComplete="off" maxLength={80} value={topic} onChange={(event) => setTopic(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="q-difficulty">Difficulty</label>
          <select className="input" id="q-difficulty" name="difficulty" value={difficulty} onChange={(event) => setDifficulty(Number(event.target.value))}>
            <option value={1}>Easy</option>
            <option value={2}>Standard</option>
            <option value={3}>Hard</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="q-text">Question</label>
        <textarea className="input" id="q-text" name="text" required lang={lang} value={text} onChange={(event) => setText(event.target.value)} />
        <p className="help">Put a formula between two dollar signs, as LaTeX.</p>
      </div>
      {kind === "mcq" && (
        <fieldset className="field">
          <legend>Options, and which one is right</legend>
          {options.map((option, place) => (
            <div className="inline" key={place}>
              <label htmlFor={`q-right-${place}`}>
                <input id={`q-right-${place}`} type="radio" name="answer" checked={answer === place} onChange={() => setAnswer(place)} /> {LETTERS[place]} is right
              </label>
              <div className="field">
                <label className="visually-hidden" htmlFor={`q-option-${place}`}>
                  Option {LETTERS[place]}
                </label>
                <input
                  className="input"
                  id={`q-option-${place}`}
                  name={`option-${place}`}
                  type="text"
                  autoComplete="off"
                  lang={lang}
                  value={option}
                  onChange={(event) => setOptions(options.map((old, at) => (at === place ? event.target.value : old)))}
                />
              </div>
            </div>
          ))}
        </fieldset>
      )}
      <div className="field">
        <label htmlFor="q-explanation">{kind === "mcq" ? "Explanation" : "Model answer"}</label>
        <textarea className="input" id="q-explanation" name="explanation" lang={lang} value={explanation} onChange={(event) => setExplanation(event.target.value)} />
        <p className={note?.error ? "help help--error" : "help"} role="status">
          {note?.text ?? ""}
        </p>
      </div>
      <div className="head__actions">
        <button type="submit" className="btn" disabled={busy} aria-busy={busy}>
          {question ? "Save the changes" : "Add the question"}
        </button>
        {question && (
          <button type="button" className="btn btn--quiet" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

type ImportResult = { added: number; duplicates: number; problems: number; errors: { number: number; message: string }[] };

function Import({ tracks }: { tracks: TrackInfo[] }) {
  const [trackSlug, setTrackSlug] = useState(tracks[0]?.slug ?? "");
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ImportResult>();
  const track = tracks.find((item) => item.slug === trackSlug);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    setResult(undefined);
    let questions: unknown;
    try {
      questions = JSON.parse(pasted);
    } catch {
      setError("That is not valid JSON. Paste a list that starts with [ and ends with ].");
      return;
    }
    if (!Array.isArray(questions)) {
      setError("Paste a list of questions: it starts with [ and ends with ].");
      return;
    }
    setBusy(true);
    try {
      const done = await admin<ImportResult>("POST", "/import", { track: trackSlug, questions });
      setResult(done);
      if (!done.problems) setPasted("");
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-form admin-card opens" onSubmit={(event) => void submit(event)} noValidate>
      <h2>Add many questions</h2>
      <p>
        Paste a JSON list in the format of the files in backend/seed/questions. Subjects for this exam:{" "}
        {(track?.subjects ?? []).map((item) => item.slug).join(", ")}. If any question has a problem, none is added.
      </p>
      <TrackSelect tracks={tracks} value={trackSlug} onChange={setTrackSlug} />
      <div className="field">
        <label htmlFor="import-json">Questions as JSON</label>
        <textarea className="input" id="import-json" name="questions" rows={12} spellCheck={false} value={pasted} onChange={(event) => setPasted(event.target.value)} />
        <p className={error ? "help help--error" : "help"} role="status">
          {error ?? (result && !result.problems ? `Added ${result.added}. ${result.duplicates} were already in the bank.` : "")}
        </p>
      </div>
      <div className="head__actions">
        <button type="submit" className="btn" disabled={busy || !pasted.trim()} aria-busy={busy}>
          Check and add
        </button>
      </div>
      {result && result.problems > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="num">Question</th>
                <th>Problem</th>
              </tr>
            </thead>
            <tbody>
              {result.errors.map((item) => (
                <tr key={item.number}>
                  <td className="num">{item.number}</td>
                  <td>{item.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </form>
  );
}
