/**
 * A glossy 3D gold padlock (transparent SVG). Closed on anything still locked,
 * open on steps that are already finished.
 */
export default function Padlock({
  size = 32,
  open = false,
  className = "",
}: {
  size?: number;
  open?: boolean;
  className?: string;
}) {
  return (
    // A plain <img> keeps the vector crisp at every size; there is nothing to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`padlock${open ? " padlock-open" : ""} ${className}`.trim()}
      src={open ? "/images/padlock-gold-open.svg" : "/images/padlock-gold.svg"}
      alt=""
      width={size}
      height={size}
      draggable={false}
    />
  );
}
