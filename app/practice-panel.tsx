"use client";

import { useEffect, useRef, useState } from "react";

const practiceText = "the best way to get better is to begin";

export default function PracticePanel() {
  const [typedText, setTypedText] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isRunning) return;

    const timer = window.setInterval(() => {
      setSeconds((current) => current + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRunning]);

  const correctCharacters = typedText
    .split("")
    .filter((character, index) => character === practiceText[index]).length;
  const accuracy =
    typedText.length === 0
      ? 100
      : Math.round((correctCharacters / typedText.length) * 100);
  const wordsPerMinute =
    seconds === 0
      ? 0
      : Math.round((typedText.length / 5) * (60 / seconds));
  const isComplete = typedText === practiceText;

  function handleChange(value: string) {
    const nextValue = value.slice(0, practiceText.length);
    setTypedText(nextValue);

    if (nextValue.length > 0) setIsRunning(true);
    if (nextValue === practiceText) setIsRunning(false);
    if (nextValue.length === 0) {
      setIsRunning(false);
      setSeconds(0);
    }
  }

  function resetPractice() {
    setTypedText("");
    setSeconds(0);
    setIsRunning(false);
    inputRef.current?.focus();
  }

  return (
    <div className="practice-card">
      <div className="practice-card-header">
        <div>
          <span className="practice-status">
            <span className="status-dot" />
            {isComplete ? "ROUND COMPLETE" : "QUICK PRACTICE"}
          </span>
          <h3>{isComplete ? "Nicely done." : "Type the sentence below."}</h3>
        </div>
        <button className="reset-button" type="button" onClick={resetPractice}>
          Reset <span aria-hidden="true">↻</span>
        </button>
      </div>

      <div className="prompt-box">
        <p aria-label="Practice sentence">
          {practiceText.split("").map((character, index) => {
            const isTyped = index < typedText.length;
            const isCorrect = typedText[index] === character;

            return (
              <span
                className={
                  isTyped
                    ? isCorrect
                      ? "prompt-correct"
                      : "prompt-incorrect"
                    : ""
                }
                key={`${character}-${index}`}
              >
                {character === " " ? "\u00a0" : character}
              </span>
            );
          })}
        </p>
      </div>

      <label className="visually-hidden" htmlFor="typing-input">
        Type the practice sentence
      </label>
      <textarea
        ref={inputRef}
        id="typing-input"
        className="typing-input"
        value={typedText}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
        placeholder="Start typing here..."
        rows={2}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
      />

      <div className="practice-card-footer">
        <div className="stat">
          <span className="stat-value">{wordsPerMinute}</span>
          <span className="stat-label">WPM</span>
        </div>
        <span className="stat-divider" />
        <div className="stat">
          <span className="stat-value">{accuracy}%</span>
          <span className="stat-label">ACCURACY</span>
        </div>
        <span className="practice-hint">
          {isComplete ? "Try again to beat your flow." : "Take your time. Accuracy first."}
        </span>
      </div>
    </div>
  );
}
