"use client";

import Link from "next/link";
import LockToggle from "./lock-toggle";
import Padlock from "./padlock";
import { lessons } from "./data";
import { isLessonUnlocked, useHydrated, useProgress, useUnlockState } from "./progress";

/** Shows the lesson only once the lesson before it has been completed. */
export default function LessonGate({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const hydrated = useHydrated();
  const progress = useProgress();
  const unlock = useUnlockState();

  if (!hydrated || isLessonUnlocked(slug, progress, unlock.levels)) return children;

  const index = lessons.findIndex((lesson) => lesson.slug === slug);
  const previous = lessons[index - 1];

  return (
    <div className="session-result lesson-locked">
      <div className="level-badge is-locked" aria-hidden="true">
        <Padlock size={46} />
      </div>
      <h2>
        Not <span>yet.</span>
      </h2>
      <p className="level-message">
        Finish <strong>{previous.title}</strong> first to unlock this lesson, or unlock all levels below.
      </p>
      <div className="result-actions">
        <Link className="button button-light" href="/learn">
          All levels
        </Link>
        <Link className="button button-dark" href={`/learn/lesson/${previous.slug}`}>
          Go to {previous.title} <span aria-hidden="true">→</span>
        </Link>
        <LockToggle scope="levels" />
      </div>
    </div>
  );
}
