"use client";

import Link from "next/link";
import type { Game } from "../data";
import { getLesson } from "../data";
import LockToggle from "../lock-toggle";
import Padlock from "../padlock";
import { isGameUnlocked, useHydrated, useProgress, useUnlockState } from "../progress";

/** Shows a game only when unlocked by progression or by the Arcade/Levels unlock toggle. */
export default function GameGate({
  game,
  children,
}: {
  game: Game;
  children: React.ReactNode;
}) {
  const hydrated = useHydrated();
  const progress = useProgress();
  const unlock = useUnlockState();

  if (!hydrated || isGameUnlocked(game, progress, unlock.arcade || unlock.levels)) {
    return children;
  }

  const afterLesson = getLesson(game.after);

  return (
    <div className="session-result lesson-locked">
      <div className="level-badge is-locked" aria-hidden="true">
        <Padlock size={46} />
      </div>
      <h2>
        Locked <span>game.</span>
      </h2>
      <p className="level-message">
        {afterLesson ? (
          <>
            Finish <strong>{afterLesson.title}</strong> to unlock {game.title}, or unlock the arcade below.
          </>
        ) : (
          <>Unlock the arcade to play {game.title} right away.</>
        )}
      </p>
      <div className="result-actions">
        <Link className="button button-light" href="/learn/arcade">
          All games
        </Link>
        {afterLesson && (
          <Link className="button button-dark" href={`/learn/lesson/${afterLesson.slug}`}>
            Go to {afterLesson.title} <span aria-hidden="true">→</span>
          </Link>
        )}
        <LockToggle scope="arcade" />
      </div>
    </div>
  );
}
