import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ActivityHeader from "../../activity-header";
import { games, getGame, levels } from "../../data";
import ArcadeGame from "../arcade-game";
import GameGate from "../game-gate";
import "../games.css";

export function generateStaticParams() {
  return games.map((game) => ({ slug: game.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/learn/games/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const game = getGame(slug);
  return { title: game ? `${game.title} — TypingPro` : "Game" };
}

export default async function GamePage({ params }: PageProps<"/learn/games/[slug]">) {
  const { slug } = await params;
  const game = getGame(slug);
  if (!game) notFound();
  const level = levels.find((item) => item.id === game.level)!;

  return (
    <main className="learn-page activity-page">
      <ActivityHeader
        backHref="/learn/arcade"
        backLabel="Back to Games"
        eyebrow={`TYPING GAME · ${level.title.toUpperCase()}`}
        title={game.title}
        description={game.description}
      />
      <GameGate game={game}>
        <ArcadeGame key={game.slug} game={game} />
      </GameGate>
    </main>
  );
}
