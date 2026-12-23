"use client";

import Link from "next/link";
import { levels } from "./data";
import { firstUnfinishedLesson, useProgress } from "./progress";

/** Jumps straight to the first lesson that isn't finished yet. */
export function ContinueButton() {
  const progress = useProgress();
  const nextLesson = firstUnfinishedLesson(progress);

  if (!nextLesson) {
    return (
      <span className="button button-dark continue-button is-done">
        All levels complete <span aria-hidden="true">★</span>
      </span>
    );
  }

  const started = Object.keys(progress).some((key) => key.startsWith("lesson:"));
  const level = levels.find((item) => item.id === nextLesson.level)!;

  return (
    <Link className="button button-dark continue-button" href={`/learn/lesson/${nextLesson.slug}`}>
      <span className="continue-label">
        <small>{started ? `Continue · ${level.title}` : "Start here"}</small>
        {nextLesson.title}
      </span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
