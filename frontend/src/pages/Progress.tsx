/** Progress: the figures, the last fourteen days, each subject, and every mock test sat. */

import type { CSSProperties } from "react";
import { Link } from "react-router-dom";

import { CheckIcon, ClockIcon } from "../components/Icons";
import { CountText, CountUp, Flame, GoIcon, Ring } from "../components/Motion";
import { Empty, Load } from "../components/States";
import { get } from "../lib/api";
import { clock, dayMonth, marks, percent, plural, weekday } from "../lib/format";
import { useCatalog, useLoad, useTitle } from "../lib/hooks";
import type { AttemptRow, Stats } from "../lib/types";

export function Progress() {
  const stats = useLoad(() => get<Stats>("/api/stats"), []);
  const attempts = useLoad(() => get<{ attempts: AttemptRow[] }>("/api/attempts"), []);
  const catalog = useCatalog();
  useTitle("Progress");
  const examName = (slug: string) => catalog.data?.tracks.find((track) => track.slug === slug)?.name ?? slug;

  return (
    <>
      <header className="head">
        <h1>Progress</h1>
      </header>
      <Load from={stats} shape="tiles" rows={3}>
        {(data) => {
          if (!data.answered) {
            return (
              <Empty title="Nothing answered yet." action={<Link className="btn" to="/">Start practising</Link>}>
                Your figures appear here after your first practice set.
              </Empty>
            );
          }
          const most = Math.max(1, ...data.days.map((day) => day.answered));
          const started = data.subjects.filter((row) => row.seen > 0);
          return (
            <>
              <dl className="stats stats--four">
                <div>
                  <dt>Answers given</dt>
                  <dd>
                    <CountUp value={data.answered} />
                  </dd>
                </div>
                <div>
                  <dt>Right</dt>
                  <dd>
                    <CountText text={percent(data.correct, data.answered)} />
                  </dd>
                </div>
                <div>
                  <dt>Day streak</dt>
                  <dd>
                    <Flame lit={data.studied_today} />
                    <CountUp value={data.streak} />
                  </dd>
                </div>
                <div>
                  <dt>Mock tests</dt>
                  <dd>
                    <CountUp value={data.tests} />
                  </dd>
                </div>
              </dl>

              <section className="opens">
                <h2>The last fourteen days</h2>
                <p>
                  {data.today ? `${plural(data.today, "answer")} today.` : "Nothing answered today yet."}{" "}
                  {data.streak > 1 && !data.studied_today ? "Answer one question to keep your streak." : ""}
                </p>
                <ol className="days" aria-label="Answers given each day">
                  {data.days.map((day, place) => {
                    const name = weekday(day.date);
                    return (
                      <li
                        key={day.date}
                        className={[place === data.days.length - 1 ? "is-today" : "", day.answered ? "" : "is-empty"].join(" ").trim() || undefined}
                        style={{ "--i": place, "--h": day.answered / most } as CSSProperties}
                      >
                        <span className="days__track" aria-hidden="true">
                          {day.answered > 0 && <span className="days__count">{day.answered}</span>}
                          <span className="days__bar" style={{ transform: `scaleY(${day.answered / most})` }} />
                        </span>
                        <span className="days__day">
                          <span aria-hidden="true">
                            {name.slice(0, 1)}
                            <span className="days__more">{name.slice(1, 2)}</span>
                          </span>
                          <span className="visually-hidden">
                            {name}: {plural(day.answered, "answer")}, {day.correct} right
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>

              <section className="opens">
                <h2>By subject</h2>
                <p>How much of each subject you have seen, and how much of that you had right at the last try.</p>
                <ul className="subjects">
                  {started.map((row, place) => (
                    <li key={`${row.track}/${row.subject}`} data-exam={row.track} style={{ "--i": Math.min(place, 8) } as CSSProperties}>
                      <Link className="subject" to={`/exam/${row.track}`}>
                        <Ring share={row.seen > 0 ? row.right / row.seen : 0} size={56} stroke={6}>
                          <span className="subject__percent">{percent(row.right, row.seen)}</span>
                        </Ring>
                        <span className="subject__body">
                          <span className="subject__name">{row.name}</span>
                          <span className="subject__exam">{examName(row.track)}</span>
                          <span className="bar" aria-hidden="true">
                            <span className="bar__fill" style={{ transform: `scaleX(${row.total > 0 ? Math.min(1, row.seen / row.total) : 0})` }} />
                          </span>
                          <span className="subject__seen">
                            Seen {row.seen} of {row.total}, {percent(row.right, row.seen)} right
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          );
        }}
      </Load>

      <section className="opens">
        <h2>Mock tests</h2>
        <Load from={attempts} rows={3}>
          {({ attempts: rows }) =>
            rows.length ? (
              <ul className="rows">
                {rows.map((row) => (
                  <li key={row.id} data-exam={row.track}>
                    <Link className="row row--lead" to={row.state === "running" ? `/attempt/${row.id}` : `/result/${row.id}`}>
                      <span className={row.state === "running" ? "row__lead row__icon row__icon--live" : "row__lead row__icon"} aria-hidden="true">
                        {row.state === "running" ? <ClockIcon /> : <CheckIcon />}
                      </span>
                      <span className="row__title row__title--small">{row.test}</span>
                      <span className="row__text">{dayMonth(row.started_at)}</span>
                      <span className="row__side">
                        <span className={row.state === "running" ? "score-pill score-pill--live" : "score-pill"}>
                          {row.state === "running" ? `Running, ${clock(row.seconds_left)} left` : `${marks(row.score)} of ${marks(row.max)}`}
                        </span>
                        <span className="examcard__go" aria-hidden="true">
                          <GoIcon />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="No mock test sat yet." action={<Link className="btn btn--quiet" to="/">Find a test</Link>}>
                Each test you finish is kept here with its score and every answer.
              </Empty>
            )
          }
        </Load>
      </section>
    </>
  );
}
