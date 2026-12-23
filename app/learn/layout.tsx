import type { Metadata } from "next";
import TopNav from "./top-nav";
import "./learn.css";

export const metadata: Metadata = {
  title: "Learn — TypingPro",
  description: "Typing lessons from beginner to pro, games, a speed test and your stats.",
};

export default function LearnLayout({ children }: LayoutProps<"/learn">) {
  return (
    <div className="learn-shell">
      <TopNav />
      <div className="learn-main">{children}</div>
    </div>
  );
}
