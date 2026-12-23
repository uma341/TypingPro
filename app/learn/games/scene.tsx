"use client";

import { useEffect, useRef } from "react";
import type { ArcadeGameKind } from "../data";
import { definitions } from "./definitions";
import { Display } from "./three/display";

/** Enough for slow scenery, and gentle on laptops that show four of these at once. */
const FRAME_MS = 1000 / 30;

/** The 3D world of a game, moving on its own. Used on the arcade cards and the start screen. */
export default function Scene({ kind, level = 0 }: { kind: ArcadeGameKind; level?: number }) {
  const hostRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const display = new Display(host, kind, { shadows: false });
    const engine = new definitions[kind].engine(display.view, {
      mode: "levels",
      difficulty: "easy",
      level,
      upgrades: {},
      random: Math.random,
    });
    // Start a little way in, so the opening title is gone and everything is in place.
    engine.idle(4);
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS - 2) return;
      engine.idle(Math.min((now - last) / 1000, 0.1));
      last = now;
      display.render(engine);
    };
    // Only scenes that are in view are drawn.
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      display.render(engine);
      last = performance.now();
      if (!still) frame = requestAnimationFrame(loop);
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      display.dispose();
    };
  }, [kind, level]);

  return <span ref={hostRef} className="zg-scene" aria-hidden="true" />;
}
