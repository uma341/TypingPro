"use client";

import Padlock from "./padlock";
import { toggleArcadeUnlock, toggleLevelsUnlock, useHydrated, useUnlockState } from "./progress";

type LockToggleProps = {
  scope: "levels" | "arcade";
};

/** One-click button to unlock everything or restore progression locks on Levels or Arcade. */
export default function LockToggle({ scope }: LockToggleProps) {
  const hydrated = useHydrated();
  const unlock = useUnlockState();
  const isUnlocked = hydrated ? unlock[scope] : false;
  const onToggle = scope === "levels" ? toggleLevelsUnlock : toggleArcadeUnlock;
  const label = isUnlocked
    ? scope === "levels"
      ? "Lock levels"
      : "Lock arcade"
    : scope === "levels"
      ? "Unlock all levels"
      : "Unlock all arcade";

  return (
    <button
      type="button"
      className={`lock-toggle${isUnlocked ? " is-unlocked" : ""}`}
      aria-pressed={isUnlocked}
      onClick={onToggle}
      title={
        isUnlocked
          ? "Click to lock items back to normal progression"
          : "Click to unlock everything right away"
      }
    >
      <Padlock size={20} open={isUnlocked} />
      <span>{label}</span>
    </button>
  );
}
