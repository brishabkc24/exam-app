/**
 * An exam's own page, which is also the home screen once someone has said
 * which exam they are preparing for: the subjects to practise, the interview
 * cards and the mock tests, each as a card in the exam's colours.
 */

import { useState } from "react";
import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";

import { ClockIcon, SheetIcon } from "../components/Icons";
import { CountText, CountUp, ExamGlyph, Flame, GoIcon, HeroScene, Ring } from "../components/Motion";
import { Empty, Load } from "../components/States";
import { api, get, messageOf } from "../lib/api";
import { clock, duration, percent, plural } from "../lib/format";
import { useCatalog, useLoad, useSession, useTitle } from "../lib/hooks";
import type { AttemptRow, Stats, Track, User } from "../lib/types";

export function Home() {
  const { user } = useSession();
  const catalog = useCatalog();
  useTitle("");
  return (
    <Load from={catalog} rows={5}>
      {({ tracks }) => {
        const mine = tracks.find((track) => track.slug === user?.track);
        return mine ? <ExamView track={mine} home /> : <ExamList tracks={tracks} pick />;
      }}
    </Load>
  );
}

export function Exams() {
  const catalog = useCatalog();
  useTitle("Exams");
  return (
    <Load from={catalog} rows={5}>
      {({ tracks }) => <ExamList tracks={tracks} />}
    </Load>
  );
}

export function ExamPage() {
  const { track: slug } = useParams();
  const catalog = useCatalog();
  return (
    <Load from={catalog} rows={5}>
      {({ tracks }) => {
        const track = tracks.find((item) => item.slug === slug);
        return track ? (
          <ExamView track={track} />
        ) : (
          <Empty title="There is no such exam." action={<Link className="btn" to="/exams">See the exams</Link>} />
        );
      }}
    </Load>
  );
}

function useMakeMine() {
  const { setUser } = useSession();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const makeMine = async (slug: string) => {
    setBusy(slug);
    setError(undefined);
    try {
      const changed = await api<{ user: User }>("PATCH", "/api/me", { track: slug });
      setUser(changed.user);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(undefined);
    }
  };
  return { makeMine, error, busy };
}

const nth = (index: number) => ({ "--i": index }) as CSSProperties;

/** Every exam as a card. On first use (`pick`) choosing one makes it the home screen. */
function ExamList({ tracks, pick = false }: { tracks: Track[]; pick?: boolean }) {
  const { user } = useSession();
  const { makeMine, error, busy } = useMakeMine();
  if (!tracks.length) return <Empty title="No exams yet.">Exams appear here once questions have been added.</Empty>;
  const questions = tracks.reduce((sum, track) => sum + track.subjects.reduce((n, subject) => n + subject.mcq + subject.qa, 0), 0);
  const tests = tracks.reduce((sum, track) => sum + track.tests.length, 0);
  return (
    <>
      <section className="hero">
        <div className="hero__text">
          <h1>{pick ? "Which exam are you preparing for?" : "Pick an exam to practise"}</h1>
          <p className="lead">{pick ? "Pick one to start. You can change it at any time." : "Open any exam to practise it."}</p>
          <ul className="hero__chips">
            <li>
              <CountUp value={questions} /> questions
            </li>
            <li>{plural(tests, "mock test")}</li>
            <li>English and नेपाली</li>
          </ul>
        </div>
        <div className="hero__scene">
          <HeroScene />
        </div>
      </section>
      {error && <p className="help help--error" role="alert">{error}</p>}
      <ul className="examgrid">
        {tracks.map((track, index) => {
          const count = track.subjects.reduce((sum, subject) => sum + subject.mcq + subject.qa, 0);
          const inside = (
            <>
              <ExamGlyph exam={track.slug} />
              <span className="examcard__title">{track.name}</span>
              <span className="examcard__text">{track.tagline}</span>
              <span className="examcard__foot">
                <span>
                  {user?.track === track.slug && !pick ? <span className="tag">Your exam</span> : plural(count, "question")}
                </span>
                <span className="examcard__go">
                  <GoIcon />
                </span>
              </span>
            </>
          );
          return (
            <li key={track.slug} className="rise" style={nth(index + 1)} data-exam={track.slug}>
              {pick ? (
                <a
                  className="examcard"
                  href={`/exam/${track.slug}`}
                  aria-busy={busy === track.slug}
                  onClick={(event) => {
                    event.preventDefault();
                    void makeMine(track.slug);
                  }}
                >
                  {inside}
                </a>
              ) : (
                <Link className="examcard" to={`/exam/${track.slug}`}>
                  {inside}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function ExamView({ track, home = false }: { track: Track; home?: boolean }) {
  const { user } = useSession();
  const { makeMine, error, busy } = useMakeMine();
  const stats = useLoad(() => get<Stats>("/api/stats"), []);
  const attempts = useLoad(() => get<{ attempts: AttemptRow[] }>("/api/attempts"), []);
  useTitle(home ? "" : track.name);

  const mine = user?.track === track.slug;
  const progress = new Map(
    (stats.data?.subjects ?? []).filter((row) => row.track === track.slug).map((row) => [row.subject, row]),
  );
  const running = attempts.data?.attempts.find((row) => row.state === "running" && row.track === track.slug);
  const practice = track.subjects.filter((subject) => subject.mcq > 0);
  const cards = track.subjects.filter((subject) => subject.qa > 0);
  const total = practice.reduce((sum, subject) => sum + subject.mcq, 0);
  const go = (
    <span className="examcard__go">
      <GoIcon />
    </span>
  );

  return (
    <div className="page-enter" data-exam={track.slug}>
      <header className="banner">
        <div className="head">
          <h1>{track.name}</h1>
          <p className="lead">{track.tagline}</p>
          <div className="head__actions">
            {home ? (
              <Link className="linkbtn" to="/exams">
                Change exam
              </Link>
            ) : mine ? (
              <span className="tag">Your exam</span>
            ) : (
              <button type="button" className="btn btn--quiet" aria-busy={busy === track.slug} disabled={!!busy} onClick={() => void makeMine(track.slug)}>
                Make this my exam
              </button>
            )}
          </div>
          {error && <p className="help help--error" role="alert">{error}</p>}
        </div>
        <ExamGlyph exam={track.slug} big />
      </header>

      {home && stats.data && (
        <dl className="stats">
          <div>
            <dt>{stats.data.streak > 0 && !stats.data.studied_today ? "Day streak, study today to keep it" : "Day streak"}</dt>
            <dd>
              <Flame lit={stats.data.studied_today} />
              <CountUp value={stats.data.streak} />
            </dd>
          </div>
          <div>
            <dt>Answered today</dt>
            <dd>
              <CountUp value={stats.data.today} />
            </dd>
          </div>
          <div>
            <dt>Right so far</dt>
            <dd>
              <CountText text={percent(stats.data.correct, stats.data.answered)} />
            </dd>
          </div>
        </dl>
      )}

      {running && (
        <section className="opens">
          <h2>A test is running</h2>
          <ul className="rows">
            <li>
              <Link className="row row--lead" to={`/attempt/${running.id}`}>
                <span className="row__lead row__icon row__icon--live">
                  <ClockIcon />
                </span>
                <span className="row__title row__title--small">{running.test}</span>
                <span className="row__text">The clock has not stopped. Carry on where you were.</span>
                <span className="row__side">{clock(running.seconds_left)} left</span>
              </Link>
            </li>
          </ul>
        </section>
      )}

      {practice.length > 0 && (
        <section className="opens">
          <h2>Practise by subject</h2>
          <p>Ten questions at a time. New ones come first, then the ones you got wrong.</p>
          <ul className="rows">
            {practice.length > 1 && (
              <li>
                <Link className="row row--lead" to={`/practice/${track.slug}`}>
                  <span className="row__lead row__icon">
                    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                      <path d="M3 6h3.500c4 0 5 10 9 10H19M3 16h3.500c1.300 0 2.300-1 3.200-2.400M19 6h-3.500c-1.300 0-2.300 1-3.200 2.400M16.500 3.500 19 6l-2.500 2.500M16.500 13.500 19 16l-2.500 2.500" />
                    </svg>
                  </span>
                  <span className="row__title row__title--small">All subjects, mixed</span>
                  <span className="row__text">{plural(total, "question")}</span>
                  <span className="row__side">{go}</span>
                </Link>
              </li>
            )}
            {practice.map((subject) => {
              const done = progress.get(subject.slug);
              const seen = Math.min(done?.seen ?? 0, subject.mcq);
              return (
                <li key={subject.slug}>
                  <Link className="row row--lead" to={`/practice/${track.slug}?subject=${subject.slug}`}>
                    <span className="row__lead">
                      <Ring share={subject.mcq ? seen / subject.mcq : 0} size={52} stroke={6}>
                        <small>{percent(seen, subject.mcq)}</small>
                      </Ring>
                    </span>
                    <span className="row__title row__title--small">{subject.name}</span>
                    <span className="row__text">
                      {seen} of {subject.mcq} seen
                    </span>
                    <span className="row__side">{go}</span>
                  </Link>
                  {subject.topics.length > 1 && (
                    <details className="topics">
                      <summary>Pick a topic</summary>
                      <ul>
                        {subject.topics.map((topic) => (
                          <li key={topic.name}>
                            <Link
                              className="btn btn--quiet btn--small"
                              to={`/practice/${track.slug}?subject=${subject.slug}&topic=${encodeURIComponent(topic.name)}`}
                            >
                              {topic.name}, {topic.count}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {cards.length > 0 && (
        <section className="opens">
          <h2>Interview cards</h2>
          <p>A question, then a model answer to compare with your own.</p>
          <ul className="rows">
            {cards.map((subject) => (
              <li key={subject.slug}>
                <Link className="row row--lead" to={`/cards/${track.slug}/${subject.slug}`}>
                  <span className="row__lead row__icon">
                    <SheetIcon />
                  </span>
                  <span className="row__title row__title--small">{subject.name}</span>
                  <span className="row__text">{plural(subject.qa, "card")}</span>
                  <span className="row__side">{go}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {track.tests.length > 0 && (
        <section className="opens">
          <h2>Mock tests</h2>
          <p>Against the clock, marked the way the real paper is.</p>
          <ul className="rows">
            {track.tests.map((test) => (
              <li key={test.slug}>
                <Link className="row row--lead" to={`/test/${test.slug}`}>
                  <span className="row__lead row__icon">
                    <ClockIcon />
                  </span>
                  <span className="row__title row__title--small">{test.name}</span>
                  <span className="row__text">
                    {plural(test.questions, "question")}, {duration(test.minutes)}. {test.description}
                  </span>
                  <span className="row__side">{go}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!practice.length && !cards.length && (
        <Empty title="No questions here yet.">This exam is listed, but its questions have not been added.</Empty>
      )}
    </div>
  );
}
