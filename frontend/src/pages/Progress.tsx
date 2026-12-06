/** Progress: the figures, the last fourteen days, each subject, and every mock test sat. */

import type { CSSProperties } from "react";
import { Link } from "react-router-dom";

import { CountText, CountUp, Flame } from "../components/Motion";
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
      <Load from={stats} rows={6}>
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
                  {data.days.map((day, place) => (
                    <li key={day.date} className={place === data.days.length - 1 ? "is-today" : undefined} style={{ "--i": place } as CSSProperties}>
                      <span className="days__track" aria-hidden="true">
                        <span className="days__bar" style={{ transform: `scaleY(${day.answered / most})` }} />
                      </span>
                      <span>
                        <span aria-hidden="true">{weekday(day.date).slice(0, 2)}</span>
                        <span className="visually-hidden">
                          {weekday(day.date)}: {plural(day.answered, "answer")}, {day.correct} right
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="opens">
                <h2>By subject</h2>
                <p>How much of each subject you have seen, and how much of that you had right at the last try.</p>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th className="num">Seen</th>
                        <th className="num">Right</th>
                      </tr>
                    </thead>
                    <tbody>
                      {started.map((row) => (
                        <tr key={`${row.track}/${row.subject}`}>
                          <td className="table__main">
                            <Link to={`/exam/${row.track}`}>{row.name}</Link>
                            <br />
                            <small className="muted">{examName(row.track)}</small>
                          </td>
                          <td className="num">
                            {row.seen} of {row.total}
                          </td>
                          <td className="num">{percent(row.right, row.seen)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Test</th>
                      <th>Date</th>
                      <th className="num">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td className="table__main">
                          <Link to={row.state === "running" ? `/attempt/${row.id}` : `/result/${row.id}`}>{row.test}</Link>
                        </td>
                        <td>{dayMonth(row.started_at)}</td>
                        <td className="num">
                          {row.state === "running" ? `Running, ${clock(row.seconds_left)} left` : `${marks(row.score)} of ${marks(row.max)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
