"use client";

import { useCallback, useState } from "react";
import type { ArcadeGameKind, Game } from "../data";
import { useHydrated, useUnlockState } from "../progress";
import { definitions } from "./definitions";
import GameMenu, { type Choice } from "./game-menu";
import GamePlay from "./game-play";
import { isLevelOpen, saveDifficulty, starKey, useGameSave, type GameSave } from "./save";
import type { Difficulty } from "./engine";

export type ArcadeGameItem = Game & { kind: ArcadeGameKind };

/** The first open level without a star, or the last one when everything is done. */
function nextLevel(save: GameSave, difficulty: Difficulty, levels: number) {
  for (let level = 0; level < levels; level++) {
    if (!save.stars[starKey(difficulty, level)]) return level;
  }
  return levels - 1;
}

export default function ArcadeGame({ game }: { game: ArcadeGameItem }) {
  // Saved progress decides what the menu shows, and only the browser has it.
  if (!useHydrated()) return <div className="zg-loading">Loading {game.title}…</div>;
  return <Arcade game={game} />;
}

/** Switches between the start screen and a running round. */
function Arcade({ game }: { game: ArcadeGameItem }) {
  const { levels } = definitions[game.kind];
  const save = useGameSave(game.kind);
  const unlock = useUnlockState();
  const [choice, setChoice] = useState<Choice>(() => ({
    mode: "levels",
    difficulty: save.difficulty,
    level: nextLevel(save, save.difficulty, levels),
  }));
  /** 0 on the start screen; goes up with every round so each one starts fresh. */
  const [round, setRound] = useState(0);

  const restart = useCallback(() => setRound((n) => n + 1), []);

  function choose(change: Partial<Choice>) {
    const next = { ...choice, ...change };
    if (change.difficulty) {
      saveDifficulty(game.kind, change.difficulty);
      if (!isLevelOpen(save, change.difficulty, next.level, unlock.arcade)) {
        next.level = nextLevel(save, change.difficulty, levels);
      }
    }
    setChoice(next);
  }

  if (round === 0) {
    return (
      <GameMenu
        game={game}
        choice={choice}
        onChoose={choose}
        onStart={(chosen) => {
          setChoice(chosen);
          restart();
        }}
      />
    );
  }

  return (
    <GamePlay
      key={round}
      game={game}
      choice={choice}
      upgrades={save.upgrades}
      onRestart={restart}
      onNext={() => {
        setChoice({ ...choice, level: Math.min(choice.level + 1, levels - 1) });
        restart();
      }}
      onHome={() => {
        setChoice({ ...choice, level: nextLevel(save, choice.difficulty, levels) });
        setRound(0);
      }}
    />
  );
}
