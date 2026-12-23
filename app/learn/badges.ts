import { gameKey, games, lessons, levels, type LevelId } from "./data";
import { gameStars, isSpeedKey, lessonKey, starsFor, type Progress } from "./progress";
import { longestStreak, type HistoryEntry } from "./stats";

export type BadgeTier = "bronze" | "silver" | "gold";

export type BadgeGroup =
  | "Levels"
  | "Stars"
  | "Speed"
  | "Accuracy"
  | "Games"
  | "Streaks"
  | "Practice";

export type Badge = {
  id: string;
  group: BadgeGroup;
  title: string;
  description: string;
  icon: string;
  tier: BadgeTier;
  /** How far along the person is: current / target. */
  measure: (context: BadgeContext) => number;
  target: number;
};

export type BadgeContext = {
  progress: Progress;
  history: HistoryEntry[];
};

export type BadgeStatus = Badge & { current: number; earned: boolean };

// ---------- Measures ----------

function lessonsDone({ progress }: BadgeContext, level?: LevelId) {
  return lessons.filter(
    (lesson) => (!level || lesson.level === level) && progress[lessonKey(lesson.slug)],
  ).length;
}

export function totalStars(progress: Progress, level?: LevelId) {
  return lessons
    .filter((lesson) => !level || lesson.level === level)
    .reduce((sum, lesson) => sum + starsFor(progress[lessonKey(lesson.slug)], lesson.level), 0);
}

/** Only lessons and speed tests measure WPM; game scores are counts. */
function speedEntries({ history, progress }: BadgeContext) {
  return {
    runs: history.filter((entry) => isSpeedKey(entry.key)),
    bests: Object.entries(progress)
      .filter(([key]) => isSpeedKey(key))
      .map(([, entry]) => entry),
  };
}

function bestWpm(context: BadgeContext) {
  const { runs, bests } = speedEntries(context);
  return Math.max(0, ...runs.map((e) => e.wpm), ...bests.map((e) => e.bestWpm));
}

function bestGameStars({ progress }: BadgeContext) {
  return Math.max(0, ...games.map((g) => gameStars(progress[gameKey(g.slug)], g.starScores)));
}

function gamesPlayed({ progress }: BadgeContext) {
  return games.filter((g) => progress[gameKey(g.slug)]).length;
}

function bestLevelStars({ progress }: BadgeContext) {
  // Share of stars earned in the best level, scaled to that level's maximum.
  return Math.max(
    ...levels.map((level) => {
      const count = lessons.filter((lesson) => lesson.level === level.id).length;
      return totalStars(progress, level.id) / (count * 3);
    }),
  );
}

function recentAccuracy(context: BadgeContext) {
  const recent = speedEntries(context).runs.slice(-10);
  if (recent.length < 10) return 0;
  return recent.reduce((sum, entry) => sum + entry.accuracy, 0) / recent.length;
}

function practiceMinutes({ history }: BadgeContext) {
  return history.reduce((sum, entry) => sum + entry.seconds, 0) / 60;
}

const levelCount = (level: LevelId) => lessons.filter((lesson) => lesson.level === level).length;

// ---------- The badges ----------

export const badges: Badge[] = [
  // Levels
  {
    id: "first-steps",
    group: "Levels",
    title: "First Steps",
    description: "Finish your first lesson.",
    icon: "👣",
    tier: "bronze",
    measure: (c) => lessonsDone(c),
    target: 1,
  },
  {
    id: "beginner-graduate",
    group: "Levels",
    title: "Beginner Graduate",
    description: "Finish every Beginner lesson.",
    icon: "🌱",
    tier: "bronze",
    measure: (c) => lessonsDone(c, "beginner"),
    target: levelCount("beginner"),
  },
  {
    id: "intermediate-graduate",
    group: "Levels",
    title: "Intermediate Graduate",
    description: "Finish every Intermediate lesson.",
    icon: "⚡",
    tier: "silver",
    measure: (c) => lessonsDone(c, "intermediate"),
    target: levelCount("intermediate"),
  },
  {
    id: "pro-graduate",
    group: "Levels",
    title: "Pro Graduate",
    description: "Finish every Pro lesson.",
    icon: "🔥",
    tier: "gold",
    measure: (c) => lessonsDone(c, "pro"),
    target: levelCount("pro"),
  },

  // Stars
  {
    id: "rising-star",
    group: "Stars",
    title: "Rising Star",
    description: "Collect 10 stars.",
    icon: "⭐",
    tier: "bronze",
    measure: (c) => totalStars(c.progress),
    target: 10,
  },
  {
    id: "star-collector",
    group: "Stars",
    title: "Star Collector",
    description: "Collect 30 stars.",
    icon: "🌟",
    tier: "silver",
    measure: (c) => totalStars(c.progress),
    target: 30,
  },
  {
    id: "perfect-level",
    group: "Stars",
    title: "Perfect Level",
    description: "Get 3 stars on every lesson of one level.",
    icon: "🏅",
    tier: "silver",
    measure: (c) => bestLevelStars(c),
    target: 1,
  },
  {
    id: "constellation",
    group: "Stars",
    title: "Constellation",
    description: "Get all 3 stars on every lesson.",
    icon: "🌌",
    tier: "gold",
    measure: (c) => totalStars(c.progress),
    target: lessons.length * 3,
  },

  // Speed
  {
    id: "speed-20",
    group: "Speed",
    title: "Warmed Up",
    description: "Reach 20 WPM.",
    icon: "🚲",
    tier: "bronze",
    measure: bestWpm,
    target: 20,
  },
  {
    id: "speed-40",
    group: "Speed",
    title: "Quick Fingers",
    description: "Reach 40 WPM.",
    icon: "🚗",
    tier: "silver",
    measure: bestWpm,
    target: 40,
  },
  {
    id: "speed-60",
    group: "Speed",
    title: "Speed Demon",
    description: "Reach 60 WPM.",
    icon: "🚀",
    tier: "gold",
    measure: bestWpm,
    target: 60,
  },

  // Accuracy
  {
    id: "sharpshooter",
    group: "Accuracy",
    title: "Sharpshooter",
    description: "Finish a lesson with 100% accuracy.",
    icon: "🎯",
    tier: "silver",
    measure: (context) => {
      const { runs, bests } = speedEntries(context);
      return Math.max(0, ...runs.map((e) => e.accuracy), ...bests.map((e) => e.bestAccuracy));
    },
    target: 100,
  },
  {
    id: "steady-hands",
    group: "Accuracy",
    title: "Steady Hands",
    description: "Average 97%+ accuracy over your last 10 sessions.",
    icon: "🧘",
    tier: "gold",
    measure: recentAccuracy,
    target: 97,
  },

  // Games
  {
    id: "arcade-rookie",
    group: "Games",
    title: "Arcade Rookie",
    description: "Play your first game.",
    icon: "🕹️",
    tier: "bronze",
    measure: gamesPlayed,
    target: 1,
  },
  {
    id: "game-star",
    group: "Games",
    title: "Game Star",
    description: "Get 3 stars on any game.",
    icon: "🎮",
    tier: "silver",
    measure: bestGameStars,
    target: 3,
  },
  {
    id: "arcade-master",
    group: "Games",
    title: "Arcade Master",
    description: "Play every game in the arcade.",
    icon: "👾",
    tier: "gold",
    measure: gamesPlayed,
    target: games.length,
  },

  // Streaks
  {
    id: "streak-3",
    group: "Streaks",
    title: "On a Roll",
    description: "Practise 3 days in a row.",
    icon: "📅",
    tier: "bronze",
    measure: (c) => longestStreak(c.history),
    target: 3,
  },
  {
    id: "streak-7",
    group: "Streaks",
    title: "Week Warrior",
    description: "Practise 7 days in a row.",
    icon: "🗓️",
    tier: "silver",
    measure: (c) => longestStreak(c.history),
    target: 7,
  },
  {
    id: "streak-30",
    group: "Streaks",
    title: "Unstoppable",
    description: "Practise 30 days in a row.",
    icon: "🏆",
    tier: "gold",
    measure: (c) => longestStreak(c.history),
    target: 30,
  },

  // Practice
  {
    id: "sessions-10",
    group: "Practice",
    title: "Getting Going",
    description: "Finish 10 sessions.",
    icon: "⌨️",
    tier: "bronze",
    measure: (c) => c.history.length,
    target: 10,
  },
  {
    id: "sessions-50",
    group: "Practice",
    title: "Dedicated",
    description: "Finish 50 sessions.",
    icon: "💪",
    tier: "silver",
    measure: (c) => c.history.length,
    target: 50,
  },
  {
    id: "hour-of-power",
    group: "Practice",
    title: "Hour of Power",
    description: "Practise for 60 minutes in total.",
    icon: "⏱️",
    tier: "gold",
    measure: practiceMinutes,
    target: 60,
  },
];

export function badgeStatuses(context: BadgeContext): BadgeStatus[] {
  return badges.map((badge) => {
    const current = badge.measure(context);
    return { ...badge, current, earned: current >= badge.target };
  });
}

/** Ids of badges earned in `after` but not in `before`. */
export function newlyEarned(before: BadgeContext, after: BadgeContext) {
  const had = new Set(badgeStatuses(before).filter((b) => b.earned).map((b) => b.id));
  return badgeStatuses(after).filter((badge) => badge.earned && !had.has(badge.id));
}
