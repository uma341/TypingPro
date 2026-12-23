"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Stars } from "./course-map";
import { levels, type LevelId } from "./data";
import { newlyEarned, type BadgeStatus } from "./badges";
import { readProgress, saveResult, starsFor } from "./progress";
import { addKeyStats, readHistory, type KeyStats } from "./stats";

/** Seconds before moving on to the next lesson automatically. */
const LESSON_COUNTDOWN = 5;
/** A little longer after finishing a whole level, to enjoy the moment. */
const LEVEL_COUNTDOWN = 8;

type TypingSessionProps = {
  progressKey: string;
  exercises: string[];
  /** The level this lesson belongs to, used for its star rating. */
  level: LevelId;
  next?: { href: string; title: string };
  /** Set when this is the last lesson of its level. */
  levelComplete?: { level: string; nextLevel?: string };
};

type Stats = { wpm: number; accuracy: number; seconds: number };

function calculateWpm(correctChars: number, elapsedMs: number) {
  if (elapsedMs < 1000) return 0;
  return Math.round(correctChars / 5 / (elapsedMs / 60000));
}

function calculateAccuracy(keystrokes: number, errors: number) {
  if (keystrokes === 0) return 100;
  return Math.max(0, Math.round(((keystrokes - errors) / keystrokes) * 100));
}

export default function TypingSession({
  progressKey,
  exercises,
  level,
  next,
  levelComplete,
}: TypingSessionProps) {
  const router = useRouter();
  /** Seconds left before auto-advancing; null when not counting down. */
  const [countdown, setCountdown] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [completedChars, setCompletedChars] = useState(0);
  const [keystrokes, setKeystrokes] = useState(0);
  const [errors, setErrors] = useState(0);
  const [result, setResult] = useState<Stats | null>(null);
  const [focused, setFocused] = useState(false);
  const [newBadges, setNewBadges] = useState<BadgeStatus[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  /** Right / wrong counts per key for this attempt, saved when it ends. */
  const keyCounts = useRef<KeyStats>({});

  const target = exercises[index];

  useEffect(() => {
    if (startedAt === null || result) return;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 250);
    return () => window.clearInterval(timer);
  }, [startedAt, result]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // After a lesson, count down and then open the next one.
  const counting = countdown !== null;
  useEffect(() => {
    if (!counting || !next) return;
    router.prefetch(next.href);
    const timer = window.setInterval(() => {
      setCountdown((value) => (value === null ? null : value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [counting, next, router]);

  useEffect(() => {
    if (countdown === 0 && next) router.push(next.href);
  }, [countdown, next, router]);

  const correctSoFar =
    completedChars +
    typed.split("").filter((character, i) => character === target[i]).length;
  const liveWpm = calculateWpm(correctSoFar, elapsedMs);
  const liveAccuracy = calculateAccuracy(keystrokes, errors);

  function handleChange(value: string) {
    if (result) return;
    const nextValue = value.slice(0, target.length);
    const start = startedAt ?? Date.now();
    if (startedAt === null && nextValue.length > 0) setStartedAt(start);

    // Count every newly added character as a keystroke.
    if (nextValue.length > typed.length) {
      let added = 0;
      let wrong = 0;
      for (let i = typed.length; i < nextValue.length; i++) {
        added++;
        const key = target[i].toLowerCase();
        const counts = (keyCounts.current[key] ??= { hits: 0, misses: 0 });
        if (nextValue[i] !== target[i]) {
          wrong++;
          counts.misses++;
        } else {
          counts.hits++;
        }
      }
      setKeystrokes((count) => count + added);
      setErrors((count) => count + wrong);

      if (nextValue === target) {
        const totalChars = completedChars + target.length;
        if (index === exercises.length - 1) {
          const elapsed = Date.now() - start;
          const finalStats = {
            wpm: calculateWpm(totalChars, elapsed),
            accuracy: calculateAccuracy(keystrokes + added, errors + wrong),
            seconds: Math.round(elapsed / 1000),
          };
          setElapsedMs(elapsed);
          setResult(finalStats);
          const before = { progress: readProgress(), history: readHistory() };
          saveResult(progressKey, finalStats.wpm, finalStats.accuracy, finalStats.seconds);
          addKeyStats(keyCounts.current);
          keyCounts.current = {};
          setNewBadges(newlyEarned(before, { progress: readProgress(), history: readHistory() }));
          if (next) setCountdown(levelComplete ? LEVEL_COUNTDOWN : LESSON_COUNTDOWN);
        } else {
          setIndex(index + 1);
        }
        setCompletedChars(totalChars);
        setTyped("");
        return;
      }
    }

    setTyped(nextValue);
  }

  function restart() {
    setIndex(0);
    setTyped("");
    setStartedAt(null);
    setElapsedMs(0);
    setCompletedChars(0);
    setKeystrokes(0);
    setErrors(0);
    setResult(null);
    setCountdown(null);
    setNewBadges([]);
    keyCounts.current = {};
    inputRef.current?.focus();
  }

  const hasMistake = typed.split("").some((character, i) => character !== target[i]);

  function renderLine(text: string, typedText: string, active: boolean) {
    return (
      <span className="session-line-text">
        {text.split("").map((character, i) => {
          let className = "";
          if (i < typedText.length) {
            className = typedText[i] === character ? "ch-correct" : "ch-wrong";
          }
          if (active && i === typedText.length && focused) className += " ch-caret";
          return (
            <span className={className} key={i}>
              {character}
            </span>
          );
        })}
        {active && typedText.length === text.length && focused && (
          <span className="ch-caret">{" "}</span>
        )}
      </span>
    );
  }

  if (result) {
    const finishedEverything = !next;
    const stars = starsFor({ bestWpm: result.wpm, bestAccuracy: result.accuracy }, level);
    const targetWpm = levels.find((item) => item.id === level)?.targetWpm ?? 0;
    return (
      <div className={`session-result${levelComplete ? " is-level-complete" : ""}`}>
        {levelComplete ? (
          <>
            <div className="level-badge" aria-hidden="true">
              ★
            </div>
            <p className="eyebrow">
              <span className="eyebrow-dot" />
              {levelComplete.level.toUpperCase()} LEVEL COMPLETE
            </p>
            <h2>
              {finishedEverything ? (
                <>
                  You did <span>it all.</span>
                </>
              ) : (
                <>
                  Level <span>up!</span>
                </>
              )}
            </h2>
            <p className="level-message">
              {levelComplete.nextLevel
                ? `You finished every ${levelComplete.level} lesson. ${levelComplete.nextLevel} is now unlocked.`
                : "You finished every lesson in every level. Amazing work!"}
            </p>
          </>
        ) : (
          <>
            <p className="eyebrow">
              <span className="eyebrow-dot" />
              LESSON COMPLETE
            </p>
            <h2>
              Nicely <span>done.</span>
            </h2>
          </>
        )}
        <div className="result-stars">
          <Stars count={stars} size="large" />
          <p>
            {stars === 3
              ? "Perfect! Three stars."
              : `Three stars: ${targetWpm}+ WPM with 95%+ accuracy. Try again to earn them!`}
          </p>
        </div>
        <div className="result-stats">
          <div>
            <strong>{result.wpm}</strong>
            <span>WPM</span>
          </div>
          <div>
            <strong>{result.accuracy}%</strong>
            <span>Accuracy</span>
          </div>
          <div>
            <strong>{result.seconds}s</strong>
            <span>Time</span>
          </div>
        </div>
        {newBadges.length > 0 && (
          <div className="new-badges" role="status">
            <p>
              New badge{newBadges.length > 1 ? "s" : ""} unlocked!{" "}
              <Link href="/learn/profile#badges">See all badges →</Link>
            </p>
            <ul>
              {newBadges.map((badge) => (
                <li key={badge.id} className={`badge-chip tier-${badge.tier}`}>
                  <span aria-hidden="true">{badge.icon}</span>
                  {badge.title}
                </li>
              ))}
            </ul>
          </div>
        )}
        {next && countdown !== null && (
          <div className="next-countdown" role="status">
            <div className="next-countdown-bar" aria-hidden="true">
              <span
                style={{
                  animationDuration: `${levelComplete ? LEVEL_COUNTDOWN : LESSON_COUNTDOWN}s`,
                }}
              />
            </div>
            {levelComplete?.nextLevel ? `Starting ${levelComplete.nextLevel}` : "Next lesson"}:{" "}
            <strong>{next.title}</strong> in {countdown}s…{" "}
            <button type="button" onClick={() => setCountdown(null)}>
              Stay here
            </button>
          </div>
        )}
        <div className="result-actions">
          <button className="button button-light" type="button" onClick={restart}>
            Try again <span aria-hidden="true">↻</span>
          </button>
          {next ? (
            <Link className="button button-dark" href={next.href}>
              {countdown !== null ? "Go now" : `Next: ${next.title}`}{" "}
              <span aria-hidden="true">→</span>
            </Link>
          ) : (
            <Link className="button button-dark" href="/learn">
              Back to all levels <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="session">
      <div className="session-stats">
        <div className="stat">
          <span className="stat-value">{liveWpm}</span>
          <span className="stat-label">WPM</span>
        </div>
        <span className="stat-divider" />
        <div className="stat">
          <span className="stat-value">{liveAccuracy}%</span>
          <span className="stat-label">ACCURACY</span>
        </div>
        <span className="stat-divider" />
        <div className="stat">
          <span className="stat-value">
            {index + 1}/{exercises.length}
          </span>
          <span className="stat-label">EXERCISE</span>
        </div>
        <button className="reset-button session-reset" type="button" onClick={restart}>
          Restart <span aria-hidden="true">↻</span>
        </button>
      </div>

      <div className="session-progress" aria-hidden="true">
        <span style={{ width: `${(index / exercises.length) * 100}%` }} />
      </div>

      <div
        className={`session-board${focused ? " is-focused" : ""}`}
        onClick={() => inputRef.current?.focus()}
      >
        <p className={`session-current${target.length > 44 ? " is-long" : ""}`}>{renderLine(target, typed, true)}</p>
        {exercises[index + 1] && (
          <p className="session-upcoming">Up next: {exercises[index + 1]}</p>
        )}

        {!focused && (
          <div className="session-focus-hint">Click here to keep typing</div>
        )}

        <label className="visually-hidden" htmlFor="session-input">
          Type the highlighted text
        </label>
        <input
          ref={inputRef}
          id="session-input"
          className="session-input"
          value={typed}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
        />
      </div>

      <p className={`session-hint${hasMistake ? " is-warning" : ""}`}>
        {hasMistake
          ? "Oops — press Backspace to fix the red letters."
          : startedAt === null
            ? "Start typing whenever you're ready. The timer begins on your first key."
            : "Keep your eyes on the screen and let your fingers find the keys."}
      </p>
    </div>
  );
}
