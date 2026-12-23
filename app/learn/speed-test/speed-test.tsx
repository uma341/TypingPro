"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { commonWords, testSentences } from "../data";
import { ShortcutBar } from "../shortcut-bar";
import { saveResult, useHydrated, useProgress } from "../progress";
import { addKeyStats, type KeyStats } from "../stats";
import {
  FONT_OPTIONS,
  fontStack,
  type FontId,
  playErrorSound,
  shuffle,
  updateSpeedTestSettings,
  useSpeedTestSettings,
} from "./settings";

const DURATIONS = [
  { seconds: 30, label: "30 sec" },
  { seconds: 60, label: "1 min" },
  { seconds: 120, label: "2 min" },
  { seconds: 300, label: "5 min" },
];

type Mode = "sentences" | "words";
type Phase = "ready" | "running" | "done";

/** Enough text that even a very fast typist won't reach the end in 5 minutes. */
function makeText(mode: Mode) {
  const pieces: string[] = [];
  let length = 0;
  while (length < 4000) {
    const batch = mode === "sentences" ? shuffle(testSentences) : shuffle(commonWords);
    pieces.push(...batch);
    length += batch.join(" ").length;
  }
  return pieces.join(" ");
}

function formatClock(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function countCorrect(typed: string, text: string) {
  let correct = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === text[i]) correct++;
  return correct;
}

/** Waits for the browser, so the shuffled text never differs from the server render. */
export default function SpeedTest() {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="profile-loading">Getting the text ready…</div>;
  return <SpeedTestBoard />;
}

function SpeedTestBoard() {
  const [duration, setDuration] = useState(60);
  const [mode, setMode] = useState<Mode>("sentences");
  const [text, setText] = useState(() => makeText("sentences"));
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<Phase>("ready");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [keystrokes, setKeystrokes] = useState(0);
  const [errors, setErrors] = useState(0);
  const [focused, setFocused] = useState(false);
  const [bestBefore, setBestBefore] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);
  const keyCounts = useRef<KeyStats>({});
  const best = useProgress()[`test:${duration}`];
  // Font style + error sound settings (saved in this browser).
  const settings = useSpeedTestSettings();
  const testFont = fontStack(settings.fontId);

  const elapsed = startedAt === null ? 0 : Math.min((now - startedAt) / 1000, duration);
  const correct = countCorrect(typed, text);
  const wpm = elapsed < 1 ? 0 : Math.round(correct / 5 / (elapsed / 60));
  const accuracy = keystrokes === 0 ? 100 : Math.round(((keystrokes - errors) / keystrokes) * 100);
  const mistakes = typed.length - correct;

  // The clock.
  useEffect(() => {
    if (phase !== "running" || startedAt === null) return;
    const timer = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t - startedAt >= duration * 1000) setPhase("done");
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, startedAt, duration]);

  // Save once when time is up.
  useEffect(() => {
    if (phase !== "done") return;
    saveResult(`test:${duration}`, wpm, accuracy, duration);
    addKeyStats(keyCounts.current);
    keyCounts.current = {};
    // Only when the test ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Keep the caret on the second visible line, so the text scrolls as you type.
  // A new font changes where lines wrap, so this also re-runs when the font
  // changes, and once more after a web font (Roboto, Poppins) finishes loading.
  useLayoutEffect(() => {
    function alignCaret() {
      const lines = linesRef.current;
      const caret = caretRef.current;
      if (!lines || !caret) return;
      const lineHeight = parseFloat(getComputedStyle(lines).lineHeight) || 48;
      const offset = Math.max(0, caret.offsetTop - lineHeight);
      lines.style.transform = `translateY(${-offset}px)`;
    }
    alignCaret();
    let active = true;
    document.fonts?.ready.then(() => {
      if (active) alignCaret();
    });
    return () => {
      active = false;
    };
  }, [typed, text, testFont]);

  function reset(options: { duration?: number; mode?: Mode; newText?: boolean } = {}) {
    const nextMode = options.mode ?? mode;
    if (options.duration) setDuration(options.duration);
    if (options.mode) setMode(options.mode);
    if (options.newText || options.mode) setText(makeText(nextMode));
    setTyped("");
    setPhase("ready");
    setStartedAt(null);
    setNow(0);
    setKeystrokes(0);
    setErrors(0);
    keyCounts.current = {};
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  // Esc or Tab restarts the same text; Enter on the result starts a new one.
  const resetRef = useRef(reset);
  useEffect(() => {
    resetRef.current = reset;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" || (event.key === "Tab" && !event.shiftKey)) {
        event.preventDefault();
        resetRef.current();
      } else if (event.key === "Enter" && phase === "done") {
        if (document.activeElement instanceof HTMLButtonElement) return;
        event.preventDefault();
        resetRef.current({ newText: true });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase]);

  function handleChange(value: string) {
    if (phase === "done") return;
    const next = value.slice(0, text.length);
    if (startedAt === null && next.length > 0) {
      const t = Date.now();
      setStartedAt(t);
      setNow(t);
      setBestBefore(best?.bestWpm ?? 0);
      setPhase("running");
    }
    // Score each newly typed character.
    if (next.length > typed.length) {
      let added = 0;
      let wrong = 0;
      let newMistake = false;
      for (let i = typed.length; i < next.length; i++) {
        added++;
        const key = text[i].toLowerCase();
        const counts = (keyCounts.current[key] ??= { hits: 0, misses: 0 });
        if (next[i] !== text[i]) {
          wrong++;
          counts.misses++;
          // A mistake is "new" only if the letter before it was right.
          // If you keep typing after an error, the following red letters
          // belong to the same mistake, so they don't beep again.
          if (i === 0 || next[i - 1] === text[i - 1]) newMistake = true;
        } else {
          counts.hits++;
        }
      }
      setKeystrokes((n) => n + added);
      setErrors((n) => n + wrong);
      // Wrong letter sound: played right away, once per new mistake.
      if (newMistake && settings.errorSound) playErrorSound();
    }
    setTyped(next);
  }

  const durationLabel = DURATIONS.find((d) => d.seconds === duration)?.label ?? "";

  if (phase === "done") {
    const newBest = wpm > bestBefore;
    return (
      <div className="session-result">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          {durationLabel.toUpperCase()} TEST · {mode === "sentences" ? "SENTENCES" : "COMMON WORDS"}
        </p>
        <h2>
          {wpm} <span>WPM</span>
        </h2>
        {newBest && wpm > 0 && <p className="level-message">🏆 New personal best!</p>}
        <div className="result-stats">
          <div>
            <strong>{wpm}</strong>
            <span>WPM</span>
          </div>
          <div>
            <strong>{accuracy}%</strong>
            <span>Accuracy</span>
          </div>
          <div>
            <strong>{correct}</strong>
            <span>Correct characters</span>
          </div>
        </div>
        <div className="result-actions">
          <Link className="button button-light" href="/learn/leaderboard">
            Leaderboard
          </Link>
          <button className="button button-light" type="button" onClick={() => reset()}>
            Same text again
          </button>
          <button
            className="button button-dark"
            type="button"
            onClick={() => reset({ newText: true })}
            autoFocus
          >
            New text <span aria-hidden="true">↻</span>
          </button>
        </div>
        <ShortcutBar
          items={[
            { keys: ["Enter"], label: "New text" },
            { keys: ["Esc"], label: "Same text again" },
          ]}
        />
      </div>
    );
  }

  // Render words as unbreakable groups so a word never splits across lines.
  const visibleEnd = Math.min(text.length, typed.length + 700);
  const words: { start: number; chars: string }[] = [];
  let cursor = 0;
  while (cursor < visibleEnd) {
    const space = text.indexOf(" ", cursor);
    const end = space === -1 ? text.length : space + 1;
    words.push({ start: cursor, chars: text.slice(cursor, end) });
    cursor = end;
  }

  return (
    <div className="speed-test">
      <div className="speed-test-bar">
        <div className="speed-test-options">
          <div className="segmented" role="group" aria-label="Test length">
            {DURATIONS.map((d) => (
              <button
                key={d.seconds}
                type="button"
                className={duration === d.seconds ? "is-on" : ""}
                aria-pressed={duration === d.seconds}
                onClick={() => reset({ duration: d.seconds })}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label="Text type">
            {(
              [
                ["sentences", "Sentences"],
                ["words", "Common words"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={mode === value ? "is-on" : ""}
                aria-pressed={mode === value}
                onClick={() => reset({ mode: value })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <button
          className="button button-light new-text"
          type="button"
          onClick={() => reset({ newText: true })}
        >
          New text
        </button>
      </div>

      {/* Settings: font style + wrong letter sound */}
      <section className="test-settings" aria-label="Typing test settings">
        <div className="test-setting">
          <label className="test-setting-label" htmlFor="font-style">
            Font style
          </label>
          <div className="select-wrap">
            <select
              id="font-style"
              className="font-select"
              value={settings.fontId}
              style={{ fontFamily: testFont }}
              onChange={(event) => {
                updateSpeedTestSettings({
                  fontId: event.target.value as FontId,
                });
                inputRef.current?.focus();
              }}
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.id} value={font.id} style={{ fontFamily: font.stack }}>
                  {font.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="test-setting">
          <span className="test-setting-label" id="error-sound-label">
            Error sound
          </span>
          <button
            type="button"
            role="switch"
            className="sound-switch"
            aria-checked={settings.errorSound}
            aria-labelledby="error-sound-label"
            onClick={() => {
              const turnOn = !settings.errorSound;
              updateSpeedTestSettings({ errorSound: turnOn });
              if (turnOn) playErrorSound(); // a quick preview of the sound
              inputRef.current?.focus();
            }}
          >
            <span className="sound-switch-track" aria-hidden="true">
              <span className="sound-switch-thumb" />
            </span>
            <span className="sound-switch-text">{settings.errorSound ? "On" : "Off"}</span>
          </button>
        </div>
      </section>

      <div className="speed-test-live">
        <span>
          <strong className={phase === "running" && duration - elapsed <= 10 ? "is-urgent" : ""}>
            {formatClock(duration - elapsed)}
          </strong>{" "}
          left
        </span>
        <span>
          <strong>{wpm}</strong> WPM
        </span>
        <span>
          <strong>{accuracy}%</strong> accuracy
        </span>
        {mistakes > 0 && (
          <span className="speed-test-fix">
            {mistakes} mistake{mistakes === 1 ? "" : "s"} to fix with Backspace
          </span>
        )}
      </div>

      <div
        className={`test-board${focused ? " is-focused" : ""}`}
        onClick={() => inputRef.current?.focus()}
      >
        {/* The chosen font is applied to the passage (and the input below). */}
        <div className="test-window" style={{ fontFamily: testFont }}>
          <div className="test-lines" ref={linesRef}>
            {words.map((word) => (
              <span key={word.start} className="test-word">
                {word.chars.split("").map((char, j) => {
                  const i = word.start + j;
                  let className = "";
                  if (i < typed.length) className = typed[i] === char ? "tc-correct" : "tc-wrong";
                  const isCaret = i === typed.length;
                  return (
                    <span
                      key={i}
                      ref={isCaret ? caretRef : undefined}
                      className={`${className}${isCaret && focused ? " tc-caret" : ""}`}
                    >
                      {char}
                    </span>
                  );
                })}
              </span>
            ))}
          </div>
        </div>
        {phase === "ready" && (
          <div className="test-hint">Start typing to begin. Press Esc to restart.</div>
        )}
        {phase === "running" && !focused && (
          <div className="test-hint">Click here to keep typing. The clock is still running!</div>
        )}

        <label className="visually-hidden" htmlFor="speed-input">
          Type the text
        </label>
        <input
          ref={inputRef}
          id="speed-input"
          className="session-input"
          style={{ fontFamily: testFont }}
          value={typed}
          onChange={(event) => handleChange(event.target.value)}
          onPaste={(event) => event.preventDefault()}
          onDrop={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoFocus
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
        />
      </div>

      <ShortcutBar
        items={[
          { keys: ["Backspace"], label: "Fix a mistake" },
          { keys: ["Esc"], label: "Restart" },
        ]}
      />
      <p className="session-hint">
        Speed counts only correct characters.
        {best ? ` Your best ${durationLabel} result: ${best.bestWpm} WPM.` : ""}
      </p>
    </div>
  );
}
