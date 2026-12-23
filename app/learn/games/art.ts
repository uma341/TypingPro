/** Drawing helpers shared by the arcade games. Everything on screen is drawn by code. */

type Ctx = CanvasRenderingContext2D;

export function font(size: number, kind: "mono" | "display" = "mono") {
  return kind === "mono"
    ? `700 ${size}px ui-monospace, Consolas, Menlo, monospace`
    : `800 ${size}px system-ui, "Segoe UI", sans-serif`;
}

export function fillSky(ctx: Ctx, w: number, h: number, colors: readonly string[]) {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

export function polygon(ctx: Ctx, points: [number, number][], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

export function roundBox(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

export function cloud(ctx: Ctx, x: number, y: number, size: number, color = "rgba(255, 255, 255, 0.8)") {
  ellipse(ctx, x, y, 44 * size, 16 * size, color);
  ellipse(ctx, x - 14 * size, y - 10 * size, 20 * size, 16 * size, color);
  ellipse(ctx, x + 12 * size, y - 14 * size, 24 * size, 20 * size, color);
}

/** A sun or moon with a soft glow around it. */
export function glow(ctx: Ctx, x: number, y: number, radius: number, color: string) {
  ctx.save();
  ctx.globalAlpha *= 0.18;
  ellipse(ctx, x, y, radius * 1.9, radius * 1.9, color);
  ellipse(ctx, x, y, radius * 1.45, radius * 1.45, color);
  ctx.restore();
  ellipse(ctx, x, y, radius, radius, color);
}

// ---------- Labels ----------

/** Text to type, centred on x and kept inside the board. Typed letters are dimmed. */
export function drawLabel(
  ctx: Ctx,
  boardWidth: number,
  text: string,
  typed: number,
  x: number,
  y: number,
  look: { active?: boolean; danger?: boolean; size?: number; bg?: string; border?: string; shake?: number } = {},
) {
  const size = look.size ?? 20;
  const shown = text.length === 1 ? text.toUpperCase() : text;
  ctx.font = font(size);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const textWidth = ctx.measureText(shown).width;
  const width = Math.max(textWidth + 20, size * 1.7);
  const jitter = look.shake ? Math.sin(look.shake * 42) * look.shake * 7 : 0;
  const left = Math.min(Math.max(x - width / 2 + jitter, 4), Math.max(boardWidth - width - 4, 4));
  const top = y - size * 0.85;
  roundBox(ctx, left, top + 3, width, size * 1.7, 9, "rgba(0, 0, 0, 0.3)");
  roundBox(
    ctx,
    left,
    top,
    width,
    size * 1.7,
    9,
    look.active ? (look.bg ?? "#d9ff67") : look.bg ?? (look.danger ? "#ffe4e6" : "#ffffff"),
  );
  if (look.border || look.danger) {
    ctx.strokeStyle = look.border ?? "#e11d48";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  const start = left + (width - textWidth) / 2;
  const typedText = shown.slice(0, typed);
  const nextChar = shown.slice(typed, typed + 1);
  const restText = shown.slice(typed + 1);
  const typedW = ctx.measureText(typedText).width;
  const nextW = ctx.measureText(nextChar).width;
  ctx.fillStyle = look.active ? "#5f7a18" : "#a3a3a3";
  ctx.fillText(typedText, start, y + 1);
  if (look.active && nextChar) {
    // Crisp highlight box under the exact next letter to type.
    roundBox(ctx, start + typedW - 2, y - size * 0.58, nextW + 4, size * 1.16, 4, "rgba(23, 23, 21, 0.12)");
  }
  ctx.fillStyle = "#171717";
  ctx.fillText(nextChar + restText, start + typedW, y + 1);
}

/** White outlined letters for balloons; the typed ones turn green. */
export function drawBalloonText(ctx: Ctx, text: string, typed: number, x: number, y: number, big = false) {
  const shown = text.length === 1 ? text.toUpperCase() : text;
  const size = big ? 64 : text.length === 1 ? 32 : 25;
  ctx.font = font(size);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const left = x - ctx.measureText(shown).width / 2;
  ctx.lineJoin = "round";
  ctx.lineWidth = size / 6;
  ctx.strokeStyle = "rgba(23, 23, 23, 0.75)";
  ctx.strokeText(shown, left, y + 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(shown, left, y + 2);
  ctx.fillStyle = "#d9ff67";
  ctx.fillText(shown.slice(0, typed), left, y + 2);
}

// ---------- Things to collect ----------

export function star(ctx: Ctx, x: number, y: number, radius: number, color = "#fbbf24", angle = 0) {
  const points: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const a = angle - Math.PI / 2 + (i * Math.PI) / 5;
    points.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  polygon(ctx, points, color);
}

export function heart(ctx: Ctx, x: number, y: number, size: number, color = "#f43f5e") {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size);
  ctx.bezierCurveTo(x - size * 1.6, y - size * 0.1, x - size * 0.8, y - size * 1.2, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.8, y - size * 1.2, x + size * 1.6, y - size * 0.1, x, y + size);
  ctx.fill();
}

/** A coin that seems to spin as the clock runs. */
export function coin(ctx: Ctx, x: number, y: number, radius: number, clock: number) {
  const width = Math.max(Math.abs(Math.cos(clock * 3)), 0.15) * radius;
  ellipse(ctx, x, y, width, radius, "#d97706");
  ellipse(ctx, x, y, width * 0.78, radius * 0.78, "#fcd34d");
}

export function banana(ctx: Ctx, x: number, y: number, size: number) {
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = size * 0.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y - size * 0.5, size * 0.9, 0.25, Math.PI * 0.85);
  ctx.stroke();
  ellipse(ctx, x + size * 0.9, y - size * 0.3, size * 0.16, size * 0.2, "#713f12");
}

export function fish(ctx: Ctx, x: number, y: number, size: number, color = "#fbbf24") {
  polygon(ctx, [[x + size * 0.8, y], [x + size * 1.5, y - size * 0.5], [x + size * 1.5, y + size * 0.5]], color);
  ellipse(ctx, x, y, size, size * 0.52, color);
  ellipse(ctx, x - size * 0.1, y + size * 0.16, size * 0.6, size * 0.22, "rgba(255, 255, 255, 0.45)");
  ellipse(ctx, x - size * 0.55, y - size * 0.1, size * 0.1, size * 0.1, "#171717");
}

export function flag(ctx: Ctx, x: number, y: number, height: number, clock: number, color = "#ef4444") {
  ctx.fillStyle = "#78716c";
  ctx.fillRect(x - 2, y - height, 4, height);
  const wave = Math.sin(clock * 5) * 4;
  polygon(
    ctx,
    [[x + 2, y - height], [x + height * 0.55, y - height * 0.82 + wave], [x + 2, y - height * 0.58]],
    color,
  );
}
