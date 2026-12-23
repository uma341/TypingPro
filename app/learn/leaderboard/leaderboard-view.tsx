"use client";

import { useState } from "react";
import { gameKey, games, getLesson } from "../data";
import { useHydrated, useProgress } from "../progress";
import { useHistory, useProfile, type HistoryEntry } from "../stats";

type Tab = "test" | "games" | "lessons";
const TEST_LENGTHS = [
  { seconds: 30, label: "30 sec" },
  { seconds: 60, label: "1 min" },
  { seconds: 120, label: "2 min" },
  { seconds: 300, label: "5 min" },
];
const MEDALS = ["🥇", "🥈", "🥉"];

function when(at: number) {
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function topRuns(history: HistoryEntry[], key: string, count: number) {
  return history
    .filter((entry) => entry.key === key)
    .sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy || a.at - b.at)
    .slice(0, count);
}

function Board({
rows,
unit,
label,
name,
avatar,
}: {
rows: HistoryEntry[];
unit: string;
label?: (e: HistoryEntry) => string;
name: string;
avatar: string;
}) {
  if (rows.length === 0) {
    return <p className="board-empty">No scores yet. Play to get on the board!</p>;
  }
  return (
    <ol className="board">
      {rows.map((entry, i) => (
        <li key={`${entry.key}-${entry.at}`} className={i < 3 ? "is-podium" : ""}>
          <span className="board-rank">{MEDALS[i] ?? i + 1}</span>
          <span className="board-who">
            <span className="board-avatar" aria-hidden="true">
              {avatar}
            </span>
            <span>
              <strong>{label ? label(entry) : name}</strong>
              <small>{when(entry.at)}</small>
            </span>
          </span>
          <span className="board-acc">{entry.accuracy}% acc</span>
          <span className="board-score">
            {entry.wpm} <small>{unit}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function LeaderboardView() {
  const hydrated = useHydrated();
  const history = useHistory();
  const progress = useProgress();
  const profile = useProfile();
  const [tab, setTab] = useState<Tab>("test");
  const [length, setLength] = useState(60);
  const name = profile.name || "You";

  if (!hydrated) return <div className="profile-loading">Loading scores…</div>;

  // Best run per lesson, fastest first.
  const lessonBest = new Map<string, HistoryEntry>();
  for (const entry of history) {
    if (!entry.key.startsWith("lesson:")) continue;
    const current = lessonBest.get(entry.key);
    if (!current || entry.wpm > current.wpm) lessonBest.set(entry.key, entry);
  }
  const lessonRows = [...lessonBest.values()].sort((a, b) => b.wpm - a.wpm).slice(0, 10);

  return (
    <div className="leaderboard">
      <div className="leaderboard-tabs">
        <div className="segmented" role="tablist" aria-label="Leaderboard">
          {(
            [
              ["test", "Speed test"],
              ["games", "Games"],
              ["lessons", "Lessons"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              className={tab === value ? "is-on" : ""}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="leaderboard-note">Your best runs on this device.</p>
      </div>

      {tab === "test" && (
        <section className="profile-card">
          <div className="profile-card-head">
            <div>
              <h2>Speed test</h2>
              <p>Your 10 fastest tests.</p>
            </div>
            <div className="segmented" role="group" aria-label="Test length">
              {TEST_LENGTHS.map((d) => (
                <button
                  key={d.seconds}
                  type="button"
                  className={length === d.seconds ? "is-on" : ""}
                  aria-pressed={length === d.seconds}
                  onClick={() => setLength(d.seconds)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <Board name={name} avatar={profile.avatar} rows={topRuns(history, `test:${length}`, 10)} unit="WPM" />
        </section>
      )}

      {tab === "games" && (
        <div className="board-games">
          {games.map((game) => (
            <section key={game.slug} className="profile-card">
              <div className="profile-card-head">
                <div>
                  <h2>
                    <span aria-hidden="true">{game.icon}</span> {game.title}
                  </h2>
                  <p>
                    Best ever: {progress[gameKey(game.slug)]?.bestWpm ?? 0} {game.scoreUnit}
                  </p>
                </div>
              </div>
              <Board name={name} avatar={profile.avatar} rows={topRuns(history, gameKey(game.slug), 5)} unit={game.scoreUnit} />
            </section>
          ))}
        </div>
      )}

      {tab === "lessons" && (
        <section className="profile-card">
          <div className="profile-card-head">
            <div>
              <h2>Fastest lessons</h2>
              <p>Your best speed on each lesson.</p>
            </div>
          </div>
          <Board
            name={name}
            avatar={profile.avatar}
            rows={lessonRows}
            unit="WPM"
            label={(entry) => getLesson(entry.key.slice(7))?.title ?? "Lesson"}
          />
        </section>
      )}
    </div>
  );
}
