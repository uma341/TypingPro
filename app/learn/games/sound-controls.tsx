"use client";

import { updateAudioSettings, useAudioSettings } from "./audio";
import {
  QUALITY_ORDER,
  QUALITY_PRESETS,
  setGraphicsQuality,
  useGraphicsQuality,
} from "./graphics-settings";

/** Music on/off, sound effects on/off, volume, and live 3D Graphics Quality (Low/Medium/High/Ultra). */
export default function SoundControls({ onChange }: { onChange?: () => void }) {
  const { music, sound, volume } = useAudioSettings();
  const quality = useGraphicsQuality();

  return (
    <div className="zg-sound" role="group" aria-label="Sound and graphics settings">
      <button
        type="button"
        className={`zg-tool${music ? " is-on" : ""}`}
        aria-pressed={music}
        onClick={() => {
          updateAudioSettings({ music: !music });
          onChange?.();
        }}
      >
        <span aria-hidden="true">🎵</span> Music {music ? "on" : "off"}
      </button>
      <button
        type="button"
        className={`zg-tool${sound ? " is-on" : ""}`}
        aria-pressed={sound}
        onClick={() => {
          updateAudioSettings({ sound: !sound });
          onChange?.();
        }}
      >
        <span aria-hidden="true">{sound ? "🔊" : "🔇"}</span> Sound {sound ? "on" : "off"}
      </button>
      <label className="zg-volume">
        Volume
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(event) => updateAudioSettings({ volume: Number(event.target.value) / 100 })}
          onPointerUp={() => onChange?.()}
        />
      </label>
      <div className="zg-quality" role="group" aria-label="3D graphics quality">
        <span className="zg-quality-label">3D Quality</span>
        {QUALITY_ORDER.map((q) => (
          <button
            key={q}
            type="button"
            className={`zg-q-btn${quality === q ? " is-on" : ""}`}
            aria-pressed={quality === q}
            onClick={() => {
              setGraphicsQuality(q);
              onChange?.();
            }}
          >
            {QUALITY_PRESETS[q].label}
          </button>
        ))}
      </div>
    </div>
  );
}
