"use client";

import Link from "next/link";
import { Stars } from "../course-map";
import { gameKey, games, getLesson, levels } from "../data";
import Scene from "../games/scene";
import Padlock from "../padlock";
import { gameStars, isGameUnlocked, useHydrated, useProgress, useUnlockState } from "../progress";

export default function ArcadeGrid() {
  const progress = useProgress();
  const hydrated = useHydrated();
  const unlock = useUnlockState();

  return (
    <ul className="zg-cards">
      {games.map((game) => {
        const best = progress[gameKey(game.slug)];
        const level = levels.find((item) => item.id === game.level)!;
        const locked = hydrated && !isGameUnlocked(game, progress, unlock.arcade);
        const afterLesson = getLesson(game.after);

        const body = (
          <>
            <span className="zg-game-picture">
              <Scene kind={game.kind} />
              <span className="zg-game-3d-badge" aria-hidden="true">
                3D · LIVE
              </span>
              {locked && (
                <span className="zg-game-lock" aria-hidden="true">
                  <Padlock size={34} />
                </span>
              )}
            </span>
            <span className="zg-game-body">
              <span className="zg-game-level">
                <span className={`level-dot level-dot-${game.level}`} /> {level.title} and up
              </span>
              <span className="zg-game-title">{game.title}</span>
              <span className="zg-game-desc">{game.description}</span>
              <span className="zg-game-foot">
                <span>
                  {locked ? (
                    afterLesson ? `Finish “${afterLesson.title}” to unlock` : "Locked"
                  ) : (
                    <>
                      <Stars count={gameStars(best, game.starScores)} />{" "}
                      {best ? `Best ${best.bestWpm.toLocaleString("en")} points` : "Not played yet"}
                    </>
                  )}
                </span>
                <span className="zg-game-play">{locked ? "Locked" : "Play"}</span>
              </span>
            </span>
          </>
        );

        return (
          <li key={game.slug}>
            {locked ? (
              <div className="zg-game is-locked" aria-disabled="true">
                {body}
              </div>
            ) : (
              <Link className="zg-game" href={`/learn/games/${game.slug}`}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
