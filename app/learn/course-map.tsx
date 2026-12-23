"use client";

import Link from "next/link";
import Padlock from "./padlock";
import {
  gameKey,
  gamesAfter,
  lessons,
  lessonsForLevel,
  levels,
  type CardArt,
  type LevelId,
} from "./data";
import {
  firstUnfinishedLesson,
  gameStars,
  isGameUnlocked,
  isLessonUnlocked,
  lessonKey,
  starsFor,
  useHydrated,
  useProgress,
  useUnlockState,
  type Progress,
} from "./progress";

export function Stars({ count, size = "small" }: { count: number; size?: "small" | "large" }) {
  return (
    <span className={`stars stars-${size}`} aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "star is-on" : "star"} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

type Step = {
  key: string;
  kind: "lesson" | "game";
  href: string;
  title: string;
  /** "Lesson" or the game type. */
  type: string;
  art?: CardArt;
  icon?: string;
  locked: boolean;
  lockedHint: string;
  isNext: boolean;
  stars: number;
};

/** The lessons of a level in order, with each game placed after its lesson. */
export function levelSteps(level: LevelId, progress: Progress, hydrated: boolean, unlocked = false): Step[] {
  const upNext = hydrated ? firstUnfinishedLesson(progress) : undefined;
  const steps: Step[] = [];
  for (const lesson of lessonsForLevel(level)) {
    const previous = lessons[lessons.indexOf(lesson) - 1];
    steps.push({
      key: lesson.slug,
      kind: "lesson",
      href: `/learn/lesson/${lesson.slug}`,
      title: lesson.title,
      type: "Lesson",
      art: lesson.art,
      locked: hydrated && !isLessonUnlocked(lesson.slug, progress, unlocked),
      lockedHint: previous ? `Finish “${previous.title}”` : "",
      isNext: upNext?.slug === lesson.slug,
      stars: starsFor(progress[lessonKey(lesson.slug)], level),
    });
    for (const game of gamesAfter(lesson.slug)) {
      const gameLocked = hydrated && !isGameUnlocked(game, progress, unlocked);
      steps.push({
        key: game.slug,
        kind: "game",
        href: `/learn/games/${game.slug}`,
        title: game.title,
        type: "Game",
        icon: game.icon,
        locked: gameLocked,
        lockedHint: gameLocked ? `Finish “${lesson.title}”` : "",
        isNext: false,
        stars: gameStars(progress[gameKey(game.slug)], game.starScores),
      });
    }
  }
  return steps;
}

const levelIcons: Record<LevelId, React.ReactNode> = {
  beginner: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" />
    </>
  ),
  intermediate: <path d="M4 18l5-6 4 3 7-9M15 6h5v5" />,
  pro: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" />
  ),
};

/** One level as a card: heading, star total and its path of lessons and games. */
export function LevelCard({ level }: { level: LevelId }) {
  const progress = useProgress();
  const hydrated = useHydrated();
  const unlock = useUnlockState();
  const info = levels.find((item) => item.id === level)!;
  const steps = levelSteps(level, progress, hydrated, unlock.levels);
  const earned = steps.reduce((sum, step) => sum + step.stars, 0);
  const done = steps.filter((step) => step.stars > 0).length;

  return (
    <section className={`level-card level-card-${level}`} id={level} aria-labelledby={`${level}-title`}>
      <header className="level-card-head">
        <h2 id={`${level}-title`}>
          <svg className="level-card-icon" viewBox="0 0 24 24" aria-hidden="true">
            {levelIcons[level]}
          </svg>
          {info.title}
        </h2>
        <p>{info.tagline}</p>
        <div className="level-card-meta">
          <span>
            <span className="level-card-star" aria-hidden="true">
              ★
            </span>{" "}
            {earned} / {steps.length * 3}
          </span>
          <span>
            {done} / {steps.length} done
          </span>
        </div>
        <div className="level-progress-bar" aria-hidden="true">
          <span style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </header>

      <ol className="level-path">
        {steps.map((step, i) => {
          const className = [
            "path-step",
            `path-step-${step.kind}`,
            step.locked ? "is-locked" : "",
            step.isNext ? "is-next" : "",
            step.stars > 0 ? "is-done" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const style = step.art
            ? ({ "--art-bg": step.art.bg, "--art-fg": step.art.fg } as React.CSSProperties)
            : undefined;
          const lessonNumber = steps.slice(0, i + 1).filter((s) => s.kind === "lesson").length;

          const body = (
            <>
              <span className="path-marker" aria-hidden="true">
                {step.locked ? (
                  <Padlock size={34} />
                ) : step.stars > 0 && !step.isNext ? (
                  <Padlock size={42} open />
                ) : step.kind === "game" ? (
                  "★"
                ) : (
                  lessonNumber
                )}
              </span>
              <span className="path-icon" style={style} aria-hidden="true">
                {step.kind === "lesson" ? step.art?.glyph : step.icon}
              </span>
              <span className="path-text">
                <span className="path-title">
                  {step.title}
                  {level === "pro" && step.kind === "game" && <span className="pro-pill-badge">PRO</span>}
                  {step.isNext && <span className="path-next">▶ Next</span>}
                </span>
                <span className="path-type">{step.locked ? step.lockedHint : step.type}</span>
                {!step.locked && <Stars count={step.stars} />}
              </span>
            </>
          );

          return (
            <li key={step.key}>
              {step.locked ? (
                <div className={className} aria-disabled="true">
                  {body}
                </div>
              ) : (
                <Link className={className} href={step.href}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
