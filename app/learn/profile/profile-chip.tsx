"use client";

import Link from "next/link";
import { badgeStatuses } from "../badges";
import { useHydrated, useProgress } from "../progress";
import { currentStreak, useHistory, useProfile } from "../stats";

/** Avatar, streak and badge count on the Learn home page; opens the profile. */
export default function ProfileChip() {
  const hydrated = useHydrated();
  const progress = useProgress();
  const history = useHistory();
  const profile = useProfile();
  const earned = badgeStatuses({ progress, history }).filter((badge) => badge.earned).length;
  const streak = hydrated ? currentStreak(history) : 0;

  return (
    <Link className="profile-chip" href="/learn/profile">
      <span className="profile-chip-avatar" aria-hidden="true">
        {profile.avatar}
      </span>
      <span className="profile-chip-text">
        <strong>{profile.name || "My profile"}</strong>
        <small>
          🔥 {streak} day streak · 🏅 {earned} badge{earned === 1 ? "" : "s"}
        </small>
      </span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
