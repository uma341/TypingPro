import type { Metadata } from "next";
import ActivityHeader from "../activity-header";
import ProfileView from "./profile-view";

export const metadata: Metadata = {
  title: "My profile — TypingPro",
  description: "Your typing speed, accuracy, daily practice, badges and stars.",
};

export default function ProfilePage() {
  return (
    <main className="learn-page wide-page">
      <ActivityHeader
        backHref="/learn"
        backLabel="Practice room"
        eyebrow="YOUR TYPING PROFILE"
        title="My profile"
        description="Track your speed and accuracy every day, keep your streak going, and collect badges as you complete levels and earn stars."
      />
      <ProfileView />
    </main>
  );
}
