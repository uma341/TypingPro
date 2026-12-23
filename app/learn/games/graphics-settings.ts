"use client";

import { useSyncExternalStore } from "react";

export type GraphicsQuality = "low" | "medium" | "high" | "ultra";

export type QualityPreset = {
  id: GraphicsQuality;
  label: string;
  maxDpr: number;
  shadows: boolean;
  shadowMapSize: number;
  bloom: boolean;
  bloomStrength: number;
  moteRatio: number;
  leafCount: number;
  maxWildlife: number;
  wildlifeRate: number;
};

export const QUALITY_PRESETS: Record<GraphicsQuality, QualityPreset> = {
  low: {
    id: "low",
    label: "Low",
    maxDpr: 1,
    shadows: false,
    shadowMapSize: 512,
    bloom: false,
    bloomStrength: 0,
    moteRatio: 0.35,
    leafCount: 0,
    maxWildlife: 2,
    wildlifeRate: 0.65,
  },
  medium: {
    id: "medium",
    label: "Medium",
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    bloom: false,
    bloomStrength: 0,
    moteRatio: 0.65,
    leafCount: 16,
    maxWildlife: 3,
    wildlifeRate: 0.85,
  },
  high: {
    id: "high",
    label: "High",
    maxDpr: 2,
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    bloomStrength: 0.14,
    moteRatio: 0.75,
    leafCount: 32,
    maxWildlife: 5,
    wildlifeRate: 1.0,
  },
  ultra: {
    id: "ultra",
    label: "Ultra",
    maxDpr: 2,
    shadows: true,
    shadowMapSize: 2048,
    bloom: true,
    bloomStrength: 0.2,
    moteRatio: 0.9,
    leafCount: 48,
    maxWildlife: 7,
    wildlifeRate: 1.35,
  },
};

export const QUALITY_ORDER: GraphicsQuality[] = ["low", "medium", "high", "ultra"];

const QUALITY_KEY = "typingpro-arcade-graphics";
const listeners = new Set<() => void>();
let currentQuality: GraphicsQuality | null = null;

function defaultQuality(): GraphicsQuality {
  if (typeof window === "undefined") return "high";
  const mobile = window.matchMedia?.("(max-width: 760px)").matches;
  return mobile ? "medium" : "high";
}

export function getGraphicsQuality(): GraphicsQuality {
  if (currentQuality) return currentQuality;
  try {
    const saved = window.localStorage.getItem(QUALITY_KEY) as GraphicsQuality | null;
    if (saved && saved in QUALITY_PRESETS) {
      currentQuality = saved;
      return currentQuality;
    }
  } catch {
    // Ignore storage access failures.
  }
  currentQuality = defaultQuality();
  return currentQuality;
}

export function setGraphicsQuality(quality: GraphicsQuality) {
  currentQuality = quality;
  try {
    window.localStorage.setItem(QUALITY_KEY, quality);
  } catch {
    // Ignore storage access failures.
  }
  listeners.forEach((fn) => fn());
}

export function subscribeGraphicsQuality(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useGraphicsQuality(): GraphicsQuality {
  return useSyncExternalStore(subscribeGraphicsQuality, getGraphicsQuality, () => "high");
}
