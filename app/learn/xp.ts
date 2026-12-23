import { badgeStatuses } from "./badges";
import { gameKey, games, lessons } from "./data";
import { gameStars, lessonKey, starsFor, type Progress } from "./progress";
import type { HistoryEntry } from "./stats";

export const XP_RULES = {
  perSession: 10,
  perStar: 25,
  perBadge: 50,
};

/**
 * XP comes from practising (every session, plus a bonus for speed or score),
 * from stars on lessons and games, and from badges.
 */
export function totalXp(progress: Progress, history: HistoryEntry[]) {
  const sessions = history.reduce((sum, entry) => {
    const bonus = entry.key.startsWith("game:") ? entry.wpm : Math.round(entry.wpm / 2);
    return sum + XP_RULES.perSession + Math.min(bonus, 60);
  }, 0);
  const lessonStars = lessons.reduce(
    (sum, lesson) => sum + starsFor(progress[lessonKey(lesson.slug)], lesson.level),
    0,
  );
  const gameStarCount = games.reduce(
    (sum, game) => sum + gameStars(progress[gameKey(game.slug)], game.starScores),
    0,
  );
  const badges = badgeStatuses({ progress, history }).filter((badge) => badge.earned).length;
  return (
    sessions +
    (lessonStars + gameStarCount) * XP_RULES.perStar +
    badges * XP_RULES.perBadge
  );
}

/** XP needed to go from `level` to the next one: 100, 150, 200, … */
export function xpForLevel(level: number) {
  return 100 + (level - 1) * 50;
}

export function levelFromXp(xp: number) {
  let level = 1;
  let remaining = xp;
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  return { level, into: remaining, needed: xpForLevel(level) };
}
