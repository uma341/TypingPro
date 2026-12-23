import type { Metadata } from "next";
import ActivityHeader from "../activity-header";
import "../games/games.css";
import LockToggle from "../lock-toggle";
import ArcadeGrid from "./arcade-grid";

export const metadata: Metadata = {
  title: "Arcade — TypingPro",
  description: "Seven typing games across Beginner, Intermediate and Pro levels.",
};

export default function ArcadePage() {
  return (
    <main className="learn-page">
      <div className="arcade-top">
        <ActivityHeader
          backHref="/learn"
          backLabel="Levels"
          eyebrow="TAKE A BREAK"
          title="Arcade"
          description="Seven typing adventures across Beginner, Intermediate and Pro."
        />
        <div className="arcade-top-actions">
          <LockToggle scope="arcade" />
        </div>
      </div>
      <ArcadeGrid />
    </main>
  );
}
