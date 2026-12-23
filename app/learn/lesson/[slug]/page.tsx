import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ActivityHeader from "../../activity-header";
import { getLesson, getNextLesson, lessons, levels } from "../../data";
import LessonGate from "../../lesson-gate";
import TypingSession from "../../typing-session";

export function generateStaticParams() {
  return lessons.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/learn/lesson/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const lesson = getLesson(slug);
  return { title: lesson ? `${lesson.title} — TypingPro` : "Lesson" };
}

export default async function LessonPage({
  params,
}: PageProps<"/learn/lesson/[slug]">) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();

  const level = levels.find((item) => item.id === lesson.level)!;
  const next = getNextLesson(slug);
  const levelIndex = levels.indexOf(level);
  const inLevel = lessons.filter((item) => item.level === lesson.level);
  const position = inLevel.indexOf(lesson) + 1;
  // Last lesson of its level when the next lesson (if any) belongs to another level.
  const isLastOfLevel = next?.level !== lesson.level;
  const nextLevel = levels[levelIndex + 1];

  return (
    <main className="learn-page activity-page">
      <ActivityHeader
        backHref={`/learn#${lesson.level}`}
        backLabel={`${level.title} lessons`}
        eyebrow={`${level.title.toUpperCase()} · LESSON ${position} OF ${inLevel.length}`}
        title={lesson.title}
        description={lesson.description}
      />
      <LessonGate slug={lesson.slug}>
        <TypingSession
          key={lesson.slug}
          progressKey={`lesson:${lesson.slug}`}
          exercises={lesson.exercises}
          level={lesson.level}
          next={next ? { href: `/learn/lesson/${next.slug}`, title: next.title } : undefined}
          levelComplete={
            isLastOfLevel ? { level: level.title, nextLevel: nextLevel?.title } : undefined
          }
        />
      </LessonGate>
    </main>
  );
}
