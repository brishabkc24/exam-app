/**
 * The way in: every exam as a card under a moving opening picture. Once
 * someone has said which exam they are preparing for, the home screen is that
 * exam's own page (see ExamView.tsx).
 */

import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";

import { CountUp, ExamGlyph, GoIcon, HeroScene, Words, usePointerGlow } from "../components/Motion";
import { Empty, Load } from "../components/States";
import { plural } from "../lib/format";
import { useCatalog, useMakeMine, useSession, useTitle } from "../lib/hooks";
import type { Track } from "../lib/types";
import { ExamView } from "./ExamView";

export function Home() {
  const { user } = useSession();
  const catalog = useCatalog();
  useTitle("");
  return (
    <Load from={catalog} shape="home">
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
    <Load from={catalog} shape="home">
      {({ tracks }) => <ExamList tracks={tracks} />}
    </Load>
  );
}

export function ExamPage() {
  const { track: slug } = useParams();
  const catalog = useCatalog();
  return (
    <Load from={catalog} shape="tiles" rows={5}>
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

const nth = (index: number) => ({ "--i": index }) as CSSProperties;
const count = (value: number) => value.toLocaleString("en-IN");
const questionsIn = (track: Track) => track.subjects.reduce((sum, subject) => sum + subject.mcq + subject.qa, 0);

/** Every exam as a card. On first use (`pick`) choosing one makes it the home screen. */
function ExamList({ tracks, pick = false }: { tracks: Track[]; pick?: boolean }) {
  const { user } = useSession();
  const { makeMine, error, busy } = useMakeMine();
  const glow = usePointerGlow<HTMLDivElement>();
  if (!tracks.length) return <Empty title="No exams yet.">Exams appear here once questions have been added.</Empty>;
  const questions = tracks.reduce((sum, track) => sum + questionsIn(track), 0);
  const tests = tracks.reduce((sum, track) => sum + track.tests.length, 0);
  // The names of everything there is to study, running along the foot of the picture.
  const subjects = [...new Set(tracks.flatMap((track) => track.subjects.map((subject) => subject.name)))];
  return (
    <div className="page-enter" ref={glow}>
      <section className="hero" data-glow>
        <span className="hero__mesh" aria-hidden="true" />
        <span className="hero__grid" aria-hidden="true" />
        <div className="hero__text">
          <h1>
            <Words text={pick ? "Which exam are you preparing for?" : "Pick an exam to practise"} accent={2} />
          </h1>
          <p className="lead">{pick ? "Pick one to start. You can change it at any time." : "Open any exam to practise it."}</p>
          <ul className="hero__facts">
            <li>
              <strong>
                <CountUp value={questions} ms={1600} />
              </strong>
              <span>questions</span>
            </li>
            <li>
              <strong>
                <CountUp value={tests} />
              </strong>
              <span>{tests === 1 ? "mock test" : "mock tests"}</span>
            </li>
            <li>
              <strong>
                <CountUp value={tracks.length} />
              </strong>
              <span>{tracks.length === 1 ? "exam" : "exams"}, English and नेपाली</span>
            </li>
          </ul>
        </div>
        <div className="hero__scene">
          <span className="hero__ring" aria-hidden="true" />
          <HeroScene />
        </div>
        <div className="hero__ticker" aria-hidden="true">
          <ul>
            {[...subjects, ...subjects].map((name, index) => (
              <li key={index}>{name}</li>
            ))}
          </ul>
        </div>
      </section>
      {error && <p className="help help--error" role="alert">{error}</p>}
      <ul className="examgrid">
        {tracks.map((track, index) => {
          const mine = user?.track === track.slug && !pick;
          const inside = (
            <>
              <span className="examcard__top">
                <ExamGlyph exam={track.slug} />
                {mine && <span className="tag">Your exam</span>}
              </span>
              <span className="examcard__title">{track.name}</span>
              <span className="examcard__text">{track.tagline}</span>
              <span className="examcard__facts">
                <span>
                  <b>{count(questionsIn(track))}</b> questions
                </span>
                {track.tests.length > 0 && (
                  <span>
                    <b>{track.tests.length}</b> {track.tests.length === 1 ? "mock test" : "mock tests"}
                  </span>
                )}
              </span>
              <span className="examcard__foot">
                <span>{pick ? "Start with this" : plural(track.subjects.length, "subject")}</span>
                <span className="examcard__go">
                  <GoIcon />
                </span>
              </span>
            </>
          );
          return (
            <li key={track.slug} className="rise" style={nth(index + 2)} data-exam={track.slug}>
              {pick ? (
                <a
                  className="examcard"
                  data-glow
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
                <Link className="examcard" data-glow to={`/exam/${track.slug}`}>
                  {inside}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
