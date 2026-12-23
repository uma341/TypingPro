"use client";

import Link from "next/link";
import Padlock from "../padlock";
import { useMemo, useState } from "react";
import { badgeStatuses, totalStars, type BadgeGroup } from "../badges";
import { Stars } from "../course-map";
import { gameKey, games, getGame, getLesson, lessons, levels } from "../data";
import { gameStars, isSpeedKey, lessonKey, starsFor, useHydrated, useProgress } from "../progress";
import {
  addDays,
  currentStreak,
  dailyTotals,
  dayKey,
  formatMinutes,
  longestStreak,
  saveProfile,
  useHistory,
  useKeyStats,
  useProfile,
  type HistoryEntry,
  type KeyStats,
} from "../stats";
import { BarChart, LineChart, type ChartPoint } from "./charts";

const AVATARS = ["🦊", "🐼", "🐯", "🦉", "🐙", "🐸", "🦄", "🐧", "🚀", "🎧", "⚡", "🌈"];
const GOALS = [5, 10, 15, 20, 30];
const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];
const BADGE_GROUPS: BadgeGroup[] = [
  "Levels",
  "Stars",
  "Speed",
  "Accuracy",
  "Games",
  "Streaks",
  "Practice",
];

type Metric = "speed" | "accuracy" | "time";

function average(values: number[]) {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
}

function shortDate(date: Date) {
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function longDate(date: Date) {
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

function itemTitle(key: string) {
  if (key.startsWith("lesson:")) return getLesson(key.slice(7))?.title ?? "Lesson";
  if (key.startsWith("game:")) return getGame(key.slice(5))?.title ?? "Arcade game";
  if (key.startsWith("test:")) return `Speed test · ${key.slice(5)}s`;
  return key;
}

export default function ProfileView() {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="profile-loading">Loading your profile…</div>;
  return <Profile />;
}

function Profile() {
  const progress = useProgress();
  const history = useHistory();
  const keyStats = useKeyStats();
  const profile = useProfile();
  const [metric, setMetric] = useState<Metric>("speed");
  const [range, setRange] = useState(30);

  const today = useMemo(() => new Date(), []);
  // Speed and accuracy come from lessons and speed tests; game scores are counts.
  const speedHistory = history.filter((entry) => isSpeedKey(entry.key));
  const recent = speedHistory.slice(-10);
  const todayTotal = dailyTotals(history, 1, today)[0];
  const goalSeconds = profile.dailyGoal * 60;
  const streak = currentStreak(history, today);
  const longest = longestStreak(history);
  const stars =
    totalStars(progress) +
    games.reduce((sum, g) => sum + gameStars(progress[gameKey(g.slug)], g.starScores), 0);
  const maxStars = (lessons.length + games.length) * 3;
  const lessonsDone = lessons.filter((lesson) => progress[lessonKey(lesson.slug)]).length;
  const bestWpm = Math.max(
    0,
    ...speedHistory.map((e) => e.wpm),
    ...Object.entries(progress)
      .filter(([key]) => isSpeedKey(key))
      .map(([, e]) => e.bestWpm),
  );
  const totalSeconds = history.reduce((sum, e) => sum + e.seconds, 0);
  const statuses = badgeStatuses({ progress, history });
  const earnedCount = statuses.filter((b) => b.earned).length;

  return (
    <div className="profile">
      {/* ---------- Header ---------- */}
      <section className="profile-card profile-head" aria-label="Your profile">
        <AvatarPicker value={profile.avatar} />
        <div className="profile-id">
          <label className="visually-hidden" htmlFor="profile-name">
            Your name
          </label>
          <input
            id="profile-name"
            className="profile-name"
            value={profile.name}
            maxLength={40}
            placeholder="Add your name"
            onChange={(event) => saveProfile({ name: event.target.value })}
          />
          <p className="profile-since">
            {history.length > 0
              ? `Typing since ${new Date(history[0].at).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}`
              : "Finish a lesson to start your typing diary."}
          </p>
          <label className="profile-goal">
            Daily goal
            <select
              value={profile.dailyGoal}
              onChange={(event) => saveProfile({ dailyGoal: Number(event.target.value) })}
            >
              {GOALS.map((goal) => (
                <option key={goal} value={goal}>
                  {goal} minutes
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="profile-today">
          <GoalRing seconds={todayTotal.seconds} goal={goalSeconds} />
          <div>
            <p className="profile-today-label">Today</p>
            <p className="profile-today-value">
              {formatMinutes(todayTotal.seconds)} <span>of {profile.dailyGoal} min</span>
            </p>
            <p className="profile-today-sub">
              {todayTotal.sessions} session{todayTotal.sessions === 1 ? "" : "s"}
              {todayTotal.seconds >= goalSeconds ? " · Goal met ✓" : ""}
            </p>
          </div>
          <div className="profile-streak" title={`Longest streak: ${longest} days`}>
            <span aria-hidden="true">🔥</span>
            <strong>{streak}</strong>
            <span>day streak</span>
          </div>
        </div>
      </section>

      {/* ---------- Overview: the first three tiles switch the chart ---------- */}
      <section className="profile-tiles" aria-label="Overview">
        <MetricTile
          active={metric === "speed"}
          onClick={() => setMetric("speed")}
          label="Speed"
          value={`${Math.round(average(recent.map((e) => e.wpm)))}`}
          unit="WPM"
          sub={`Best ${bestWpm} WPM`}
        />
        <MetricTile
          active={metric === "accuracy"}
          onClick={() => setMetric("accuracy")}
          label="Accuracy"
          value={recent.length ? `${Math.round(average(recent.map((e) => e.accuracy)))}` : "—"}
          unit={recent.length ? "%" : ""}
          sub="Last 10 sessions"
        />
        <MetricTile
          active={metric === "time"}
          onClick={() => setMetric("time")}
          label="Practice time"
          value={formatMinutes(totalSeconds)}
          sub={`${history.length} sessions`}
        />
        <div className="metric-tile">
          <span className="metric-label">Lessons</span>
          <span className="metric-value">
            {lessonsDone}
            <small>/{lessons.length}</small>
          </span>
          <span className="metric-sub">completed</span>
        </div>
        <div className="metric-tile">
          <span className="metric-label">Stars</span>
          <span className="metric-value">
            {stars}
            <small>/{maxStars}</small>
          </span>
          <span className="metric-sub">collected ★</span>
        </div>
        <a className="metric-tile" href="#badges">
          <span className="metric-label">Badges</span>
          <span className="metric-value">
            {earnedCount}
            <small>/{statuses.length}</small>
          </span>
          <span className="metric-sub">earned →</span>
        </a>
      </section>

      {/* ---------- Chart ---------- */}
      <section className="profile-card" aria-labelledby="chart-title">
        <div className="profile-card-head">
          <div>
            <h2 id="chart-title">
              {metric === "speed" ? "Speed" : metric === "accuracy" ? "Accuracy" : "Practice time"} per
              day
            </h2>
            <p>
              {metric === "time"
                ? "Minutes you practised each day."
                : `Your average ${metric === "speed" ? "WPM" : "accuracy"} on the days you practised. Gaps are days off.`}
            </p>
          </div>
          <div className="segmented" role="group" aria-label="Time range">
            {RANGES.map((option) => (
              <button
                key={option.days}
                type="button"
                className={range === option.days ? "is-on" : ""}
                aria-pressed={range === option.days}
                onClick={() => setRange(option.days)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <ProgressChart history={history} metric={metric} days={range} today={today} />
      </section>

      {/* ---------- Activity calendar ---------- */}
      <section className="profile-card" aria-labelledby="activity-title">
        <div className="profile-card-head">
          <div>
            <h2 id="activity-title">Daily activity</h2>
            <p>Each square is one day. Darker means closer to your {profile.dailyGoal}-minute goal.</p>
          </div>
          <p className="profile-card-note">
            Longest streak: <strong>{longest} days</strong>
          </p>
        </div>
        <ActivityCalendar history={history} goalSeconds={goalSeconds} today={today} />
      </section>

      {/* ---------- Keyboard ---------- */}
      <section className="profile-card" aria-labelledby="keys-title">
        <div className="profile-card-head">
          <div>
            <h2 id="keys-title">Keyboard accuracy</h2>
            <p>How often you hit each key correctly, across all your lessons.</p>
          </div>
        </div>
        <KeyboardMap stats={keyStats} />
      </section>

      {/* ---------- Levels ---------- */}
      <section className="profile-card" aria-labelledby="levels-title">
        <div className="profile-card-head">
          <div>
            <h2 id="levels-title">Levels</h2>
            <p>Finish every lesson to complete a level, and earn 3 stars on each to master it.</p>
          </div>
        </div>
        <div className="profile-levels">
          {levels.map((level) => {
            const inLevel = lessons.filter((lesson) => lesson.level === level.id);
            const done = inLevel.filter((lesson) => progress[lessonKey(lesson.slug)]).length;
            const levelStars = totalStars(progress, level.id);
            const mastered = levelStars === inLevel.length * 3;
            const complete = done === inLevel.length;
            return (
              <div key={level.id} className={`profile-level${complete ? " is-complete" : ""}`}>
                <div className="profile-level-top">
                  <span className={`level-dot level-dot-${level.id}`} />
                  <h3>{level.title}</h3>
                  <span className="profile-level-state">
                    {mastered ? "🏅 Mastered" : complete ? "✓ Complete" : `${done}/${inLevel.length} lessons`}
                  </span>
                </div>
                <div className="level-progress-bar" aria-hidden="true">
                  <span style={{ width: `${(done / inLevel.length) * 100}%` }} />
                </div>
                <p className="profile-level-stars">
                  <span aria-hidden="true">★</span> {levelStars} / {inLevel.length * 3} stars
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- Badges ---------- */}
      <section className="profile-card" id="badges" aria-labelledby="badges-title">
        <div className="profile-card-head">
          <div>
            <h2 id="badges-title">Badges</h2>
            <p>
              {earnedCount} of {statuses.length} earned. Complete levels, collect stars and practise
              every day to unlock them all.
            </p>
          </div>
        </div>
        {BADGE_GROUPS.map((group) => (
          <div key={group} className="badge-group">
            <h3>{group}</h3>
            <ul className="badge-grid">
              {statuses
                .filter((badge) => badge.group === group)
                .map((badge) => {
                  const shown = Math.min(Math.floor(badge.current), badge.target);
                  return (
                    <li
                      key={badge.id}
                      className={`badge tier-${badge.tier}${badge.earned ? " is-earned" : ""}`}
                    >
                      <span className="badge-medal" aria-hidden="true">
                        {badge.earned ? badge.icon : <Padlock size={36} />}
                      </span>
                      <span className="badge-title">{badge.title}</span>
                      <span className="badge-desc">{badge.description}</span>
                      {badge.earned ? (
                        <span className="badge-state">Earned · {badge.tier}</span>
                      ) : (
                        <span className="badge-progress">
                          <span className="level-progress-bar" aria-hidden="true">
                            <span style={{ width: `${(shown / badge.target) * 100}%` }} />
                          </span>
                          {badge.target === 1 && badge.id === "perfect-level"
                            ? `${Math.round(badge.current * 100)}%`
                            : `${shown} / ${badge.target}`}
                        </span>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </section>

      {/* ---------- Recent sessions (also the table view of the charts) ---------- */}
      <section className="profile-card" aria-labelledby="recent-title">
        <div className="profile-card-head">
          <div>
            <h2 id="recent-title">Recent sessions</h2>
            <p>Your last 15 lessons.</p>
          </div>
        </div>
        <RecentTable history={history} />
      </section>
    </div>
  );
}

// ---------- Pieces ----------

function AvatarPicker({ value }: { value: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="avatar-picker">
      <button
        type="button"
        className="profile-avatar"
        aria-label="Change avatar"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {value}
        <span className="profile-avatar-edit" aria-hidden="true">
          ✎
        </span>
      </button>
      {open && (
        <div className="avatar-menu" role="group" aria-label="Pick an avatar">
          {AVATARS.map((avatar) => (
            <button
              key={avatar}
              type="button"
              className={avatar === value ? "is-on" : ""}
              onClick={() => {
                saveProfile({ avatar });
                setOpen(false);
              }}
            >
              {avatar}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GoalRing({ seconds, goal }: { seconds: number; goal: number }) {
  const share = Math.min(seconds / goal, 1);
  const r = 26;
  const length = 2 * Math.PI * r;
  return (
    <svg className="goal-ring" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle className="goal-ring-track" cx="32" cy="32" r={r} />
      <circle
        className="goal-ring-fill"
        cx="32"
        cy="32"
        r={r}
        strokeDasharray={`${share * length} ${length}`}
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="32" textAnchor="middle" dominantBaseline="central">
        {Math.round(share * 100)}%
      </text>
    </svg>
  );
}

function MetricTile({
  active,
  onClick,
  label,
  value,
  unit,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  value: string;
  unit?: string;
  sub: string;
}) {
  return (
    <button
      type="button"
      className={`metric-tile is-button${active ? " is-on" : ""}`}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="metric-label">{label}</span>
      <span className="metric-value">
        {value}
        {unit && <small> {unit}</small>}
      </span>
      <span className="metric-sub">{sub}</span>
    </button>
  );
}

function ProgressChart({
  history,
  metric,
  days,
  today,
}: {
  history: HistoryEntry[];
  metric: Metric;
  days: number;
  today: Date;
}) {
  const totals = dailyTotals(history, days, today);
  const byDay = new Map<string, HistoryEntry[]>();
  for (const entry of history) {
    // Speed and accuracy charts only use lessons and speed tests.
    if (metric !== "time" && !isSpeedKey(entry.key)) continue;
    const key = dayKey(entry.at);
    byDay.set(key, [...(byDay.get(key) ?? []), entry]);
  }

  if (history.length === 0) {
    return (
      <div className="chart-empty">
        <p>No sessions yet. Finish a lesson and your graph starts here.</p>
        <Link className="button button-dark" href="/learn">
          Start a lesson →
        </Link>
      </div>
    );
  }

  const points: ChartPoint[] = totals.map((total) => {
    const entries = byDay.get(total.day) ?? [];
    const sessions = `${entries.length} session${entries.length === 1 ? "" : "s"}`;
    let value: number | null = null;
    if (metric === "time") value = total.seconds / 60;
    else if (entries.length)
      value = average(entries.map((e) => (metric === "speed" ? e.wpm : e.accuracy)));
    return {
      label: longDate(total.date),
      short: shortDate(total.date),
      value,
      detail: entries.length ? sessions : undefined,
    };
  });

  if (metric === "time") {
    return <BarChart points={points} unit="min" label={`Minutes practised per day, last ${days} days`} />;
  }
  return (
    <LineChart
      points={points}
      unit={metric === "speed" ? "WPM" : "%"}
      max={metric === "accuracy" ? 100 : undefined}
      min={metric === "accuracy" ? 60 : 0}
      label={`Average ${metric === "speed" ? "words per minute" : "accuracy"} per day, last ${days} days`}
    />
  );
}

const WEEKS = 18;

function ActivityCalendar({
  history,
  goalSeconds,
  today,
}: {
  history: HistoryEntry[];
  goalSeconds: number;
  today: Date;
}) {
  const [hover, setHover] = useState<string | null>(null);
  // Start on a Monday so each column is one week.
  const offset = (today.getDay() + 6) % 7;
  const count = (WEEKS - 1) * 7 + offset + 1;
  const totals = dailyTotals(history, count, today);
  const columns: (typeof totals)[] = [];
  totals.forEach((total, i) => {
    const column = Math.floor(i / 7);
    (columns[column] ??= []).push(total);
  });

  function level(seconds: number) {
    if (seconds <= 0) return 0;
    const share = seconds / goalSeconds;
    if (share < 0.25) return 1;
    if (share < 0.5) return 2;
    if (share < 1) return 3;
    return 4;
  }

  const hovered = totals.find((t) => t.day === hover);

  return (
    <div className="calendar-wrap">
      <div className="calendar">
        <div className="calendar-days" aria-hidden="true">
          {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="calendar-grid" onMouseLeave={() => setHover(null)}>
          {columns.map((column, c) => (
            <div key={c} className="calendar-col">
              <span className="calendar-month" aria-hidden="true">
                {column[0].date.getDate() <= 7 ? column[0].date.toLocaleDateString(undefined, { month: "short" }) : ""}
              </span>
              {column.map((total) => (
                <span
                  key={total.day}
                  className={`calendar-cell level-${level(total.seconds)}${total.day === dayKey(today) ? " is-today" : ""}`}
                  aria-label={`${longDate(total.date)}: ${total.sessions ? `${formatMinutes(total.seconds)}, ${total.sessions} sessions` : "no practice"}`}
                  role="img"
                  onMouseEnter={() => setHover(total.day)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="calendar-foot">
        <p className="calendar-readout" aria-live="polite">
          {hovered
            ? `${longDate(hovered.date)}: ${hovered.sessions ? `${formatMinutes(hovered.seconds)} · ${hovered.sessions} session${hovered.sessions === 1 ? "" : "s"}` : "no practice"}`
            : "Hover a day to see your practice."}
        </p>
        <div className="calendar-legend">
          <span>None</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className={`calendar-cell level-${l}`} aria-hidden="true" />
          ))}
          <span>Goal met</span>
        </div>
      </div>
    </div>
  );
}

const KEY_ROWS = ["1234567890-=", "qwertyuiop[]", "asdfghjkl;'", "zxcvbnm,./"];
const MIN_PRESSES = 5;

function keyLevel(entry: { hits: number; misses: number } | undefined) {
  if (!entry || entry.hits + entry.misses < MIN_PRESSES) return { className: "is-empty", accuracy: null };
  const accuracy = entry.hits / (entry.hits + entry.misses);
  const error = 1 - accuracy;
  const className =
    error < 0.03 ? "is-good" : error < 0.08 ? "err-1" : error < 0.15 ? "err-2" : "err-3";
  return { className, accuracy };
}

function KeyboardMap({ stats }: { stats: KeyStats }) {
  const [hover, setHover] = useState<string | null>(null);
  const weakest = Object.entries(stats)
    .filter(([, e]) => e.hits + e.misses >= MIN_PRESSES)
    .map(([key, e]) => ({ key, accuracy: e.hits / (e.hits + e.misses), presses: e.hits + e.misses }))
    .filter((k) => k.accuracy < 1)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  function describe(key: string) {
    const entry = stats[key];
    const name = key === " " ? "Space" : key.toUpperCase();
    if (!entry || entry.hits + entry.misses < MIN_PRESSES) return `${name}: not enough practice yet`;
    const presses = entry.hits + entry.misses;
    return `${name}: ${Math.round((entry.hits / presses) * 100)}% accurate (${presses} presses)`;
  }

  function renderKey(char: string, wide = false) {
    const { className } = keyLevel(stats[char]);
    return (
      <span
        className={`kb-key ${className}${wide ? " is-space" : ""}`}
        key={char}
        role="img"
        aria-label={describe(char)}
        onMouseEnter={() => setHover(char)}
      >
        {char === " " ? "space" : char.toUpperCase()}
      </span>
    );
  }

  return (
    <div className="keys-layout">
      <div>
        <div className="kb" onMouseLeave={() => setHover(null)}>
          {KEY_ROWS.map((row, r) => (
            <div key={row} className={`kb-row kb-row-${r}`}>
              {row.split("").map((char) => renderKey(char))}
            </div>
          ))}
          <div className="kb-row">
            {renderKey(" ", true)}
          </div>
        </div>
        <div className="calendar-foot">
          <p className="calendar-readout" aria-live="polite">
            {hover ? describe(hover) : "Hover a key to see its accuracy."}
          </p>
          <div className="kb-legend">
            <span className="kb-swatch is-empty" aria-hidden="true" /> Not enough data
            <span className="kb-swatch is-good" aria-hidden="true" /> 97%+
            <span className="kb-swatch err-1" aria-hidden="true" /> 92–97%
            <span className="kb-swatch err-2" aria-hidden="true" /> 85–92%
            <span className="kb-swatch err-3" aria-hidden="true" /> Below 85%
          </div>
        </div>
      </div>

      <div className="weak-keys">
        <h3>Keys to practise</h3>
        {weakest.length === 0 ? (
          <p className="weak-empty">
            {Object.keys(stats).length === 0
              ? "Finish a lesson to see which keys trip you up."
              : "No problem keys. Every key is spot on! 🎯"}
          </p>
        ) : (
          <ol>
            {weakest.map((k) => (
              <li key={k.key}>
                <kbd>{k.key === " " ? "Space" : k.key.toUpperCase()}</kbd>
                <span className="weak-bar" aria-hidden="true">
                  <span style={{ width: `${k.accuracy * 100}%` }} />
                </span>
                <strong>{Math.round(k.accuracy * 100)}%</strong>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function RecentTable({ history }: { history: HistoryEntry[] }) {
  const rows = history.slice(-15).reverse();
  if (rows.length === 0) return <p className="weak-empty">No sessions yet.</p>;
  return (
    <div className="table-wrap">
      <table className="recent-table">
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Activity</th>
            <th scope="col" className="num">Result</th>
            <th scope="col" className="num">Accuracy</th>
            <th scope="col" className="num">Time</th>
            <th scope="col">Stars</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => {
            const lesson = entry.key.startsWith("lesson:") ? getLesson(entry.key.slice(7)) : undefined;
            const game = entry.key.startsWith("game:") ? getGame(entry.key.slice(5)) : undefined;
            const run = { bestWpm: entry.wpm, bestAccuracy: entry.accuracy };
            const stars = lesson
              ? starsFor(run, lesson.level)
              : game
                ? gameStars(run, game.starScores)
                : 0;
            const date = new Date(entry.at);
            const isToday = dayKey(date) === dayKey(new Date());
            const isYesterday = dayKey(date) === dayKey(addDays(new Date(), -1));
            return (
              <tr key={entry.at}>
                <td>
                  {isToday ? "Today" : isYesterday ? "Yesterday" : shortDate(date)},{" "}
                  {date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                </td>
                <td>
                  {lesson ? (
                    <Link href={`/learn/lesson/${lesson.slug}`}>{lesson.title}</Link>
                  ) : game ? (
                    <Link href={`/learn/games/${game.slug}`}>{game.title}</Link>
                  ) : (
                    itemTitle(entry.key)
                  )}
                </td>
                <td className="num">
                  {entry.wpm} {game ? game.scoreUnit : isSpeedKey(entry.key) ? "WPM" : "points"}
                </td>
                <td className="num">{entry.accuracy}%</td>
                <td className="num">{formatMinutes(entry.seconds)}</td>
                <td>{lesson || game ? <Stars count={stars} /> : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
