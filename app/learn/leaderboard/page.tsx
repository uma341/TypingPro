import type { Metadata } from "next";
import ActivityHeader from "../activity-header";
import LeaderboardView from "./leaderboard-view";

export const metadata: Metadata = {
  title: "Leaderboard — TypingPro",
  description: "Your best speed tests, game scores and lesson speeds.",
};

export default function LeaderboardPage() {
  return (
    <main className="learn-page wide-page">
      <ActivityHeader
        backHref="/learn"
        backLabel="Levels"
        eyebrow="HALL OF FAME"
        title="Leaderboard"
        description="Your top speed tests, game high scores and fastest lessons. Beat your own records!"
      />
      <LeaderboardView />
    </main>
  );
}
