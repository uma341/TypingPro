"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Stars } from "../course-map";
import { gameKey, type ArcadeGameKind, type Game } from "../data";
import { saveResult } from "../progress";
import { ShortcutBar } from "../shortcut-bar";
import { playSound, startMusic, stopMusic } from "./audio";
import { definitions, difficulties } from "./definitions";
import { seededRandom, type GameEngine } from "./engine";
import type { Choice } from "./game-menu";
import GlassKeyboard3D, { type KeyFeedback } from "./glass-keyboard-3d";
import { recordRound, today, type RoundResult } from "./save";
import SoundControls from "./sound-controls";
import { Display } from "./three/display";

/** The part of the round shown outside the canvas and synced to the 3D glass keyboard. */
const readHud = (engine: GameEngine) => {
  const active = engine.activeWord;
  return {
    score: engine.score,
    lives: engine.lives,
    maxLives: engine.maxLives,
    combo: engine.combo,
    accuracy: engine.accuracy,
    wpm: engine.wpm,
    hits: engine.hits,
    misses: engine.misses,
    coins: engine.coins,
    seconds: Math.floor(engine.time),
    countdown: engine.countdown,
    progress: engine.progress,
    status: engine.status,
    prompt: engine.prompt,
    word: active?.word ?? "",
    typed: active?.typed ?? 0,
    candidates: engine.candidateKeys.join(","),
    special: engine.specialLabel,
  };
};

type Hud = ReturnType<typeof readHud>;

const sameHud = (a: Hud, b: Hud) => (Object.keys(a) as (keyof Hud)[]).every((key) => a[key] === b[key]);

const clockText = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function performanceRank(result: RoundResult): { grade: string; label: string } {
  if (!result.won) return { grade: "TRY", label: "Keep Going" };
  if (result.accuracy >= 97 && result.wpm >= 45) return { grade: "S+", label: "Grandmaster" };
  if (result.accuracy >= 94 && result.wpm >= 32) return { grade: "S", label: "Ace Typist" };
  if (result.accuracy >= 90 && result.wpm >= 22) return { grade: "A", label: "Sharpshooter" };
  if (result.accuracy >= 82) return { grade: "B", label: "Rising Star" };
  return { grade: "C", label: "Cleared" };
}

type GamePlayProps = {
  game: Game & { kind: ArcadeGameKind };
  choice: Choice;
  upgrades: Record<string, number>;
  onRestart: () => void;
  onNext: () => void;
  onHome: () => void;
};

/** One round: the live HUD, 3D stage, transparent 3D glass keyboard, and pause/result screens. */
export default function GamePlay({ game, choice, upgrades, onRestart, onNext, onHome }: GamePlayProps) {
  const definition = definitions[game.kind];
  const [paused, setPaused] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(true);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [keyFeedback, setKeyFeedback] = useState<KeyFeedback | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const displayRef = useRef<Display | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const feedbackSeqRef = useRef(0);
  const running = !paused && !result;
  const endsByItself = choice.mode !== "free";

  useEffect(() => {
    rootRef.current?.scrollIntoView({ block: "start" });
  }, []);

  // Sends a single letter into the active engine and reports hit/miss to the 3D glass keyboard.
  const handleCharInput = useCallback((rawChar: string) => {
    const engine = engineRef.current;
    if (!engine || engine.outcome) return;
    const char = rawChar.toLowerCase();
    if (char < "a" || char > "z") return;
    const beforeHits = engine.hits;
    const beforeMisses = engine.misses;
    engine.press(char);
    const seq = ++feedbackSeqRef.current;
    if (engine.hits > beforeHits) {
      setKeyFeedback({ key: char, result: "correct", seq });
    } else if (engine.misses > beforeMisses) {
      setKeyFeedback({ key: char, result: "wrong", seq });
    }
  }, []);

  // The 3D picture stays up through pauses and the results.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const display = new Display(host, game.kind);
    displayRef.current = display;
    const observer = new ResizeObserver(() => {
      if (engineRef.current) display.render(engineRef.current);
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      display.dispose();
      displayRef.current = null;
    };
  }, [game.kind]);

  // The round itself. Pausing stops this effect; the engine keeps its state in the ref.
  useEffect(() => {
    const display = displayRef.current;
    if (!display || !running) return;
    if (!engineRef.current) {
      const created = new definition.engine(display.view, {
        ...choice,
        upgrades,
        random: choice.mode === "daily" ? seededRandom(`${game.kind} ${today()} ${choice.difficulty}`) : Math.random,
      });
      created.onSound = (sound) => playSound(sound, created.combo);
      engineRef.current = created;
      playSound("start");
    }
    const engine = engineRef.current;
    startMusic(definition.track);
    inputRef.current?.focus({ preventScroll: true });

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      engine.update(Math.min(Math.max(now - last, 0) / 1000, 0.05));
      last = now;
      display.render(engine);
      const next = readHud(engine);
      setHud((current) => (current && sameHud(current, next) ? current : next));
      if (engine.finished) {
        if (engine.hits > 0) saveResult(gameKey(game.slug), engine.score, engine.accuracy, Math.round(engine.time));
        setResult(recordRound(game.kind, engine, definition.achievements));
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      stopMusic();
    };
  }, [running, definition, choice, upgrades, game.kind, game.slug]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing || result) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setPaused((value) => !value);
        return;
      }
      if (paused) return;
      if (event.key === "Tab" && !event.shiftKey) {
        event.preventDefault();
        onRestart();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        engineRef.current?.backspace();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        engineRef.current?.move(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        engineRef.current?.move(1);
      } else if (event.key === "Enter") {
        if (event.repeat || document.activeElement instanceof HTMLButtonElement) return;
        event.preventDefault();
        engineRef.current?.special();
      } else if (event.key.length === 1) {
        // Also stops Space from scrolling the page or pressing a focused button.
        event.preventDefault();
        const char = event.key.toLowerCase();
        if (!event.repeat && char >= "a" && char <= "z") handleCharInput(char);
      }
    }
    function pauseWhenHidden() {
      if (document.hidden && !result) setPaused(true);
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", pauseWhenHidden);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
    };
  }, [paused, result, onRestart, handleCharInput]);

  const focusBoard = () => inputRef.current?.focus({ preventScroll: true });

  function finishNow() {
    engineRef.current?.stop();
    setPaused(false);
  }

  const difficulty = difficulties.find((item) => item.id === choice.difficulty)!;
  const isLevel = choice.mode === "levels";
  const hasNext = isLevel && result?.won && choice.level + 1 < definition.levels;
  const shortcuts = [
    { keys: ["Esc"], label: "Pause / resume" },
    { keys: ["Tab"], label: "Restart" },
    ...(definition.shortcuts ?? []),
    ...(hud?.special ? [{ keys: ["Enter"], label: hud.special }] : []),
  ];
  const activeWord = hud?.word ? { word: hud.word, typed: hud.typed } : null;
  const candidateKeys = hud?.candidates ? hud.candidates.split(",").filter(Boolean) : [];
  const timerValue = hud?.countdown !== null && hud?.countdown !== undefined ? hud.countdown : hud?.seconds ?? 0;
  const timerLabel = hud?.countdown !== null && hud?.countdown !== undefined ? "Countdown" : "Time";
  const rank = result ? performanceRank(result) : null;

  return (
    <div className="zg-play" data-game={game.kind} ref={rootRef}>
      {/* Sleek Live Gaming HUD Strip */}
      <div className="zg-bar" aria-label="Live game statistics">
        <span className="zg-bar-score">
          <small>Score</small>
          <strong>{(hud?.score ?? 0).toLocaleString("en")}</strong>
        </span>
        <span>
          <small>{timerLabel}</small>
          <strong>{clockText(timerValue)}</strong>
        </span>
        <span>
          <small>WPM</small>
          <strong>{hud?.wpm ?? 0}</strong>
        </span>
        <span>
          <small>Accuracy</small>
          <strong>{hud?.accuracy ?? 100}%</strong>
        </span>
        <span>
          <small>Level</small>
          <strong>{isLevel ? `Lv ${choice.level + 1}` : choice.mode.toUpperCase()}</strong>
        </span>
        <span>
          <small>Combo</small>
          <strong>×{hud?.combo ?? 0}</strong>
        </span>
        <span>
          <small>Coins</small>
          <strong>{hud?.coins ?? 0}</strong>
        </span>
        {choice.mode !== "free" && choice.mode !== "abc" && choice.mode !== "blitz" && (
          <span className="zg-lives" role="img" aria-label={`${hud?.lives ?? 0} lives left`}>
            {Array.from({ length: Math.max(hud?.lives ?? 0, 0) }, (_, i) => (
              <span key={i}>♥</span>
            ))}
          </span>
        )}
      </div>

      {/* Interactive 3D Game Stage */}
      <div className="zg-board" onClick={focusBoard}>
        <div ref={hostRef} className="zg-scene" role="img" aria-label={`${game.title} 3D game board`} />
        <p className="zg-status">
          {isLevel ? `Level ${choice.level + 1} · ` : ""}
          {hud?.status}
        </p>
        {typeof hud?.progress === "number" && (
          <div className="zg-progress" role="progressbar" aria-label="Level progress" aria-valuenow={Math.round(hud.progress * 100)}>
            <span style={{ width: `${hud.progress * 100}%` }} />
          </div>
        )}
        <p className="visually-hidden" aria-live="polite" data-prompt={hud?.prompt}>
          {running && hud?.prompt ? `Type ${hud.prompt}` : ""}
        </p>
        {/* Hidden input fallback for mobile software keyboards when the 3D keyboard is hidden */}
        <input
          ref={inputRef}
          className="zg-input"
          aria-label={`Type here to play ${game.title}`}
          value=""
          onChange={(event) => {
            if (!running) return;
            for (const char of event.target.value.toLowerCase()) {
              if (char >= "a" && char <= "z") handleCharInput(char);
            }
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
        />

        {paused && !result && (
          <div className="zg-panel zg-panel-glass" role="dialog" aria-label="Paused">
            <span className="zg-panel-eyebrow">GAME PAUSED</span>
            <h2>Paused</h2>
            <p>Take a breath. Your 3D arena is waiting for you.</p>
            <SoundControls />
            <div className="zg-actions">
              <button type="button" className="button button-dark" onClick={() => setPaused(false)} autoFocus>
                ▶ Resume
              </button>
              <button type="button" className="button button-light" onClick={onRestart}>
                ↻ Restart
              </button>
              {!endsByItself && (
                <button type="button" className="button button-light" onClick={finishNow}>
                  Finish and save
                </button>
              )}
              <button type="button" className="button button-light" onClick={onHome}>
                Level select
              </button>
              <Link className="button button-light" href="/learn/arcade">
                ← Back to Games
              </Link>
            </div>
          </div>
        )}

        {result && (
          <div className={`zg-panel zg-panel-glass ${result.won ? "is-win" : "is-lose"}`} role="dialog" aria-label="Results">
            {rank && (
              <div className="zg-rank-badge" aria-label={`Rank ${rank.grade}: ${rank.label}`}>
                <strong>{rank.grade}</strong>
                <span>{rank.label}</span>
              </div>
            )}
            <h2>
              {isLevel ? (result.won ? `Level ${choice.level + 1} Complete!` : "Game Over") : result.won ? "Victory!" : "Game Over"}
            </h2>
            {isLevel && result.won && <Stars count={result.stars} size="large" />}
            <p>
              {result.isBest ? "🏆 New best score! " : ""}
              {isLevel && !result.won
                ? "So close — jump back in and conquer this level."
                : isLevel && result.stars < 3
                  ? "For 3 stars: 94% accuracy and at most one lost heart."
                  : `${definition.modes.find((item) => item.id === choice.mode)!.label}${choice.mode === "abc" ? "" : ` · ${difficulty.label}`}`}
            </p>
            <dl className="zg-results">
              <div>
                <dt>Score</dt>
                <dd>{result.score.toLocaleString("en")}</dd>
              </div>
              <div>
                <dt>WPM</dt>
                <dd>{result.wpm}</dd>
              </div>
              <div>
                <dt>Accuracy</dt>
                <dd>{result.accuracy}%</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd>{clockText(result.seconds)}</dd>
              </div>
              <div>
                <dt>Correct keys</dt>
                <dd>{result.hits}</dd>
              </div>
              <div>
                <dt>Wrong keys</dt>
                <dd>{result.misses}</dd>
              </div>
              <div>
                <dt>Best combo</dt>
                <dd>{result.bestCombo}</dd>
              </div>
              <div>
                <dt>Coins</dt>
                <dd>+{result.coins}</dd>
              </div>
            </dl>
            {isLevel && result.won && definition.stickers[choice.level] && (
              <p className="zg-earned">Sticker unlocked: {definition.stickers[choice.level]}</p>
            )}
            {result.earned.length > 0 && (
              <p className="zg-earned">
                {result.earned.map((item) => `${item.icon} ${item.title}`).join("  ·  ")}
              </p>
            )}
            <div className="zg-actions">
              {hasNext && (
                <button type="button" className="button button-dark" onClick={onNext} autoFocus>
                  Next level →
                </button>
              )}
              <button
                type="button"
                className={`button ${hasNext ? "button-light" : "button-dark"}`}
                onClick={onRestart}
                autoFocus={!hasNext}
              >
                ↻ Play again
              </button>
              <button type="button" className="button button-light" onClick={onHome}>
                Levels
              </button>
              <Link className="button button-light" href="/learn/arcade">
                ← All Games
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Futuristic Transparent Glass 3D Keyboard for ALL 7 games */}
      {showKeyboard && (
        <GlassKeyboard3D
          gameKind={game.kind}
          activeWord={activeWord}
          candidateKeys={candidateKeys}
          feedback={keyFeedback}
          hits={hud?.hits ?? 0}
          misses={hud?.misses ?? 0}
          combo={hud?.combo ?? 0}
          disabled={!running}
          specialLabel={hud?.special}
          showLaneKeys={game.kind === "tommy-q"}
          showBackspace={game.kind === "type-toss"}
          onPressChar={handleCharInput}
          onBackspace={() => engineRef.current?.backspace()}
          onSpecial={() => engineRef.current?.special()}
          onMove={(delta) => engineRef.current?.move(delta)}
        />
      )}

      {/* Game Controls & Audio Toolbar */}
      <div className="zg-toolbar">
        <button type="button" className="zg-tool" disabled={result !== null} onClick={() => setPaused((value) => !value)}>
          {paused ? "▶ Resume" : "⏸ Pause"}
        </button>
        <button type="button" className="zg-tool" onClick={onRestart}>
          ↻ Restart
        </button>
        <button type="button" className="zg-tool" onClick={onHome}>
          ⌂ Menu
        </button>
        <Link className="zg-tool" href="/learn/arcade">
          ← Games
        </Link>
        <button
          type="button"
          className={`zg-tool${showKeyboard ? " is-on" : ""}`}
          aria-pressed={showKeyboard}
          onClick={() => {
            setShowKeyboard((v) => !v);
            focusBoard();
          }}
        >
          ⌨ 3D Keyboard {showKeyboard ? "on" : "off"}
        </button>
        {hud?.special && (
          <button
            type="button"
            className="zg-tool zg-tool-special"
            disabled={!running}
            onClick={() => {
              engineRef.current?.special();
              focusBoard();
            }}
          >
            ⚡ {hud.special}
          </button>
        )}
        <SoundControls onChange={focusBoard} />
        <ShortcutBar items={shortcuts} />
      </div>
    </div>
  );
}
