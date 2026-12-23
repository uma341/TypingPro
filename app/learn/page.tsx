import { LevelCard } from "./course-map";
import { levels } from "./data";
import { ContinueButton } from "./level-progress";
import LockToggle from "./lock-toggle";
import ProfileChip from "./profile/profile-chip";

export default function LevelsHome() {
  return (
    <main className="learn-page">
      <header className="learn-hero">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            YOUR PRACTICE ROOM
          </p>
          <h1>Levels</h1>
          <p className="learn-hero-copy">
            Start with Beginner if you are new to touch typing. Each lesson unlocks the next one,
            and games open up along the path as you go. Collect up to three stars on every step.
          </p>
        </div>
        <div className="learn-hero-side">
          <ProfileChip />
          <div className="learn-hero-actions">
            <LockToggle scope="levels" />
            <ContinueButton />
          </div>
        </div>
      </header>

      <div className="level-cards">
        {levels.map((level) => (
          <LevelCard key={level.id} level={level.id} />
        ))}
      </div>
    </main>
  );
}
