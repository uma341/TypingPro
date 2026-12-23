"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ArcadeGameKind } from "../data";
import "./glass-keyboard-3d.css";

export type KeyFeedback = {
  key: string;
  result: "correct" | "wrong";
  seq: number;
};

type GlassKeyboard3DProps = {
  gameKind: ArcadeGameKind;
  activeWord: { word: string; typed: number } | null;
  candidateKeys: string[];
  feedback: KeyFeedback | null;
  hits: number;
  misses: number;
  combo: number;
  disabled?: boolean;
  specialLabel?: string | null;
  showLaneKeys?: boolean;
  showBackspace?: boolean;
  onPressChar: (char: string) => void;
  onBackspace?: () => void;
  onSpecial?: () => void;
  onMove?: (delta: -1 | 1) => void;
};

const ROW_TOP = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"] as const;
const ROW_HOME = ["a", "s", "d", "f", "g", "h", "j", "k", "l"] as const;
const ROW_BOTTOM = ["z", "x", "c", "v", "b", "n", "m"] as const;

const THEME_ACCENT: Record<ArcadeGameKind, { accent: string; glow: string; secondary: string }> = {
  "jungle-jump": { accent: "#a3e635", glow: "rgba(163, 230, 53, 0.55)", secondary: "#34d399" },
  "word-blaster": { accent: "#38bdf8", glow: "rgba(56, 189, 248, 0.58)", secondary: "#a855f7" },
  "penguin-trek": { accent: "#7dd3fc", glow: "rgba(125, 211, 252, 0.58)", secondary: "#38bdf8" },
  "letter-balloons": { accent: "#fbbf24", glow: "rgba(251, 191, 36, 0.55)", secondary: "#38bdf8" },
  "keyboard-jump": { accent: "#d9ff67", glow: "rgba(217, 255, 103, 0.55)", secondary: "#38bdf8" },
  "type-toss": { accent: "#22d3ee", glow: "rgba(34, 211, 238, 0.58)", secondary: "#a855f7" },
  "tommy-q": { accent: "#bef264", glow: "rgba(190, 242, 100, 0.55)", secondary: "#f59e0b" },
};

/**
 * Futuristic transparent glassmorphism 3D QWERTY keyboard shared by all 7 games.
 * Tracks physical keys in real time, supports touch/click input, and glows
 * required letters, green hits, and red mistakes with smooth 3D keycap depression.
 */
export default function GlassKeyboard3D({
  gameKind,
  activeWord,
  candidateKeys,
  feedback,
  hits,
  misses,
  combo,
  disabled = false,
  specialLabel,
  showLaneKeys = false,
  showBackspace = false,
  onPressChar,
  onBackspace,
  onSpecial,
  onMove,
}: GlassKeyboard3DProps) {
  const [pressedKeys, setPressedKeys] = useState<Record<string, boolean>>({});
  const [flash, setFlash] = useState<KeyFeedback | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const lastSeqRef = useRef<number>(0);

  // Track physical keyboard hold/release states so keys visibly depress in 3D.
  useEffect(() => {
    function onDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const k = e.key.toLowerCase();
      if ((k.length === 1 && k >= "a" && k <= "z") || k === " " || k === "enter" || k === "backspace" || k === "arrowup" || k === "arrowdown") {
        setPressedKeys((prev) => (prev[k] ? prev : { ...prev, [k]: true }));
      }
    }
    function onUp(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      setPressedKeys((prev) => {
        if (!prev[k]) return prev;
        const next = { ...prev };
        delete next[k];
        return next;
      });
    }
    function onBlur() {
      setPressedKeys({});
    }
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // Show a crisp 320ms green/red neon flash whenever a new feedback event arrives.
  useEffect(() => {
    if (!feedback || feedback.seq === lastSeqRef.current) return;
    lastSeqRef.current = feedback.seq;
    const raf = requestAnimationFrame(() => setFlash(feedback));
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setFlash(null), 320);
    return () => {
      cancelAnimationFrame(raf);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, [feedback]);

  const { nextKey, upcomingSet, candidateSet } = useMemo(() => {
    const word = activeWord?.word?.toLowerCase() ?? "";
    const typed = activeWord?.typed ?? 0;
    const next = word[typed] ?? "";
    const upcoming = new Set<string>();
    for (let i = typed + 1; i < word.length; i++) {
      const ch = word[i];
      if (ch && ch !== next) upcoming.add(ch);
    }
    const candidates = new Set<string>();
    for (const c of candidateKeys) {
      const lower = c.toLowerCase();
      if (lower && lower !== next) candidates.add(lower);
    }
    return { nextKey: next, upcomingSet: upcoming, candidateSet: candidates };
  }, [activeWord, candidateKeys]);

  const theme = THEME_ACCENT[gameKind];

  function triggerPointerPress(code: string, action: () => void) {
    if (disabled) return;
    setPressedKeys((prev) => ({ ...prev, [code]: true }));
    action();
    window.setTimeout(() => {
      setPressedKeys((prev) => {
        if (!prev[code]) return prev;
        const next = { ...prev };
        delete next[code];
        return next;
      });
    }, 140);
  }

  function renderLetterKey(letter: string) {
    const isNext = !disabled && letter === nextKey;
    const isUpcoming = !disabled && upcomingSet.has(letter);
    const isCandidate = !disabled && candidateSet.has(letter);
    const isPressed = Boolean(pressedKeys[letter]);
    const isCorrectFlash = flash?.key === letter && flash.result === "correct";
    const isWrongFlash = flash?.key === letter && flash.result === "wrong";
    const isHoming = letter === "f" || letter === "j";

    const cls = [
      "gk-key",
      isNext ? "is-next" : "",
      isUpcoming ? "is-upcoming" : "",
      isCandidate && !isUpcoming ? "is-candidate" : "",
      isPressed ? "is-pressed" : "",
      isCorrectFlash ? "is-correct" : "",
      isWrongFlash ? "is-wrong" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button
        key={letter}
        type="button"
        className={cls}
        aria-label={`Key ${letter.toUpperCase()}`}
        onPointerDown={(e) => {
          e.preventDefault();
          triggerPointerPress(letter, () => onPressChar(letter));
        }}
      >
        <span className="gk-key-sheen" aria-hidden="true" />
        <span className="gk-key-cap">
          <span className="gk-key-label">{letter.toUpperCase()}</span>
          {isHoming && <span className="gk-homing-bar" aria-hidden="true" />}
          {isNext && <span className="gk-next-dot" aria-hidden="true" />}
        </span>
      </button>
    );
  }

  const wordText = activeWord?.word ?? "";
  const typedLen = activeWord?.typed ?? 0;
  const typedPart = wordText.slice(0, typedLen);
  const currentChar = wordText.slice(typedLen, typedLen + 1);
  const restPart = wordText.slice(typedLen + 1);

  return (
    <section
      className={`gk-stage${disabled ? " is-disabled" : ""}`}
      data-game={gameKind}
      style={
        {
          "--gk-accent": theme.accent,
          "--gk-glow": theme.glow,
          "--gk-secondary": theme.secondary,
        } as React.CSSProperties
      }
      aria-label="Interactive 3D transparent glass keyboard"
    >
      {/* Live typing ribbon integrated into the top bezel */}
      <div className="gk-bezel">
        <div className="gk-word-readout" aria-live="polite">
          <span className="gk-bezel-tag">NEXT TARGET</span>
          {wordText ? (
            <span className={`gk-word-tokens${flash?.result === "wrong" ? " is-shake" : ""}`}>
              {typedPart && <span className="gk-tok-done">{typedPart.toUpperCase()}</span>}
              {currentChar && <span className="gk-tok-cur">{currentChar.toUpperCase()}</span>}
              {restPart && <span className="gk-tok-rest">{restPart.toUpperCase()}</span>}
            </span>
          ) : (
            <span className="gk-word-idle">Ready — watch for incoming words</span>
          )}
        </div>

        <div className="gk-indicators">
          <span className={`gk-pill gk-pill-ok${flash?.result === "correct" ? " is-pulse" : ""}`}>
            ✓ {hits}
          </span>
          <span className={`gk-pill gk-pill-err${flash?.result === "wrong" ? " is-pulse" : ""}`}>
            ✕ {misses}
          </span>
          {combo >= 5 && <span className="gk-pill gk-pill-combo">⚡ {combo}×</span>}
        </div>
      </div>

      {/* True 3D perspective transparent glass keyboard deck */}
      <div className="gk-perspective">
        <div className="gk-deck">
          <div className="gk-glass-sweep" aria-hidden="true" />
          <div className="gk-underglow" aria-hidden="true" />

          {/* Top QWERTY Row */}
          <div className="gk-row gk-row-top">
            {ROW_TOP.map(renderLetterKey)}
            {showBackspace && onBackspace && (
              <button
                type="button"
                className={`gk-key gk-key-wide gk-key-util${pressedKeys.backspace ? " is-pressed" : ""}`}
                aria-label="Backspace — switch target"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerPointerPress("backspace", onBackspace);
                }}
              >
                <span className="gk-key-sheen" aria-hidden="true" />
                <span className="gk-key-cap">
                  <span className="gk-key-label">⌫</span>
                  <span className="gk-key-sub">SWAP</span>
                </span>
              </button>
            )}
          </div>

          {/* Home ASDF Row */}
          <div className="gk-row gk-row-home">
            {ROW_HOME.map(renderLetterKey)}
            {specialLabel && onSpecial && (
              <button
                type="button"
                className={`gk-key gk-key-wide gk-key-special${pressedKeys.enter ? " is-pressed" : ""}`}
                aria-label={`${specialLabel} (Enter)`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerPointerPress("enter", onSpecial);
                }}
              >
                <span className="gk-key-sheen" aria-hidden="true" />
                <span className="gk-key-cap">
                  <span className="gk-key-label">⏎</span>
                  <span className="gk-key-sub">{specialLabel.split(" ")[0].toUpperCase()}</span>
                </span>
              </button>
            )}
          </div>

          {/* Bottom ZXCV Row */}
          <div className="gk-row gk-row-bottom">
            {showLaneKeys && onMove && (
              <button
                type="button"
                className={`gk-key gk-key-util${pressedKeys.arrowup ? " is-pressed" : ""}`}
                aria-label="Move up a lane"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerPointerPress("arrowup", () => onMove(-1));
                }}
              >
                <span className="gk-key-sheen" aria-hidden="true" />
                <span className="gk-key-cap">
                  <span className="gk-key-label">↑</span>
                </span>
              </button>
            )}
            {ROW_BOTTOM.map(renderLetterKey)}
            {showLaneKeys && onMove && (
              <button
                type="button"
                className={`gk-key gk-key-util${pressedKeys.arrowdown ? " is-pressed" : ""}`}
                aria-label="Move down a lane"
                onPointerDown={(e) => {
                  e.preventDefault();
                  triggerPointerPress("arrowdown", () => onMove(1));
                }}
              >
                <span className="gk-key-sheen" aria-hidden="true" />
                <span className="gk-key-cap">
                  <span className="gk-key-label">↓</span>
                </span>
              </button>
            )}
          </div>

          {/* Translucent Glass Spacebar & Status Strip */}
          <div className="gk-row gk-row-space">
            <div className={`gk-key gk-key-space${pressedKeys[" "] ? " is-pressed" : ""}`} aria-hidden="true">
              <span className="gk-key-sheen" />
              <span className="gk-key-cap">
                <span className="gk-space-bar" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
