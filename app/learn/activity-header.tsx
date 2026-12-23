import Link from "next/link";

type ActivityHeaderProps = {
  backHref: string;
  backLabel: string;
  eyebrow: string;
  title: string;
  description: string;
};

export default function ActivityHeader({
  backHref,
  backLabel,
  eyebrow,
  title,
  description,
}: ActivityHeaderProps) {
  return (
    <header className="activity-header">
      <Link className="text-link activity-back" href={backHref}>
        ← {backLabel}
      </Link>
      <p className="eyebrow">
        <span className="eyebrow-dot" />
        {eyebrow}
      </p>
      <h1>{title}</h1>
      <p className="activity-description">{description}</p>
    </header>
  );
}
