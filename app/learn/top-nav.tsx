"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useHydrated, useProgress } from "./progress";
import { useHistory } from "./stats";
import { levelFromXp, totalXp } from "./xp";

const links = [
  { href: "/learn", label: "Levels", match: (p: string) => p === "/learn" || p.startsWith("/learn/lesson") },
  { href: "/learn/arcade", label: "Arcade", match: (p: string) => p.startsWith("/learn/arcade") || p.startsWith("/learn/games") },
  { href: "/learn/speed-test", label: "Speed test", match: (p: string) => p.startsWith("/learn/speed-test") },
  { href: "/learn/profile", label: "My stats", match: (p: string) => p.startsWith("/learn/profile") },
  { href: "/learn/leaderboard", label: "Leaderboard", match: (p: string) => p.startsWith("/learn/leaderboard") },
];

function XpPill() {
  const hydrated = useHydrated();
  const progress = useProgress();
  const history = useHistory();
  const xp = hydrated ? totalXp(progress, history) : 0;
  const { level, into, needed } = levelFromXp(xp);
  return (
    <Link
      className="xp-pill"
      href="/learn/profile"
      title={`${xp} XP in total · ${needed - into} XP to level ${level + 1}`}
      aria-label={`Level ${level}, ${into} of ${needed} XP to the next level`}
    >
      <strong>Lv {level}</strong>
      <span className="xp-bar" aria-hidden="true">
        <span style={{ width: `${(into / needed) * 100}%` }} />
      </span>
    </Link>
  );
}

export default function TopNav() {
  const pathname = usePathname();
  return (
    <header className="top-nav">
      <Link className="brand top-nav-brand" href="/" aria-label="TypingPro home">
        <span className="brand-mark" aria-hidden="true">
          t
        </span>
        <span>
          Typing<span className="brand-light">Pro</span>
        </span>
      </Link>
      <nav className="top-nav-links" aria-label="Main">
        {links.map((link) => {
          const active = link.match(pathname);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`top-nav-link${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <XpPill />
    </header>
  );
}
