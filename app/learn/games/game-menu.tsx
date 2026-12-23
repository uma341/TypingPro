"use client";

import Link from "next/link";
import { Stars } from "../course-map";
import type { ArcadeGameKind, Game } from "../data";
import LockToggle from "../lock-toggle";
import { useUnlockState } from "../progress";
import { definitions, difficulties } from "./definitions";
import type { Difficulty, Mode } from "./engine";
import { buyUpgrade, isLevelOpen, starKey, today, useGameSave } from "./save";
import Scene from "./scene";
import SoundControls from "./sound-controls";

export type Choice = { mode: Mode; difficulty: Difficulty; level: number };

type GameMenuProps = {
  game: Game & { kind: ArcadeGameKind };
  choice: Choice;
  onChoose: (change: Partial<Choice>) => void;
  onStart: (choice: Choice) => void;
};

/** The start screen: mode, difficulty, levels, instructions, upgrades and achievements. */
export default function GameMenu({ game, choice, onChoose, onStart }: GameMenuProps) {
  const definition = definitions[game.kind];
  const save = useGameSave(game.kind);
  const unlock = useUnlockState();
  const { mode, difficulty, level } = choice;
  const perWorld = definition.levels / definition.worlds.length;
  const starCount = Object.values(save.stars).reduce((sum, stars) => sum + stars, 0);
  const playsLevels = mode === "levels";
  const best = save.best[`${mode}:${difficulty}`] ?? 0;
  const dailyScore = save.daily.day && save.daily.day === today() ? save.daily.score : 0;

  return (
    <div className="zg-menu">
      <section className="zg-hero" aria-label={`Start ${game.title}`}>
        <Scene kind={game.kind} level={playsLevels ? level : 0} />
        <div className="zg-hero-text">
          <p className="zg-hero-title">{game.title}</p>
          <button type="button" className="zg-start" onClick={() => onStart(choice)} autoFocus>
            ▶ {playsLevels ? `Start level ${level + 1}` : "Start game"}
          </button>
          <p className="zg-hero-hint">or press Enter</p>
        </div>
      </section>

      <div className="zg-menu-grid">
        <section className="zg-card">
          <h2>Game mode</h2>
          <div className="zg-options" role="group" aria-label="Game mode">
            {definition.modes.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === mode ? "is-on" : ""}
                aria-pressed={item.id === mode}
                onClick={() => onChoose({ mode: item.id })}
              >
                <strong>{item.label}</strong>
                <small>{item.hint}</small>
              </button>
            ))}
          </div>

          {mode !== "abc" && (
            <>
              <h2>Difficulty</h2>
              <div className="zg-options zg-options-row" role="group" aria-label="Difficulty">
                {difficulties.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={item.id === difficulty ? "is-on" : ""}
                    aria-pressed={item.id === difficulty}
                    onClick={() => onChoose({ difficulty: item.id })}
                  >
                    <strong>{item.label}</strong>
                    <small>{item.name}</small>
                  </button>
                ))}
              </div>
            </>
          )}

          <h2>Sound</h2>
          <SoundControls />
        </section>

        <section className="zg-card">
          <h2>How to play</h2>
          <ul className="zg-how">
            {definition.howTo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <dl className="zg-facts">
            <div>
              <dt>Best score</dt>
              <dd>{best.toLocaleString("en")}</dd>
            </div>
            <div>
              <dt>Best speed</dt>
              <dd>{save.bestWpm} WPM</dd>
            </div>
            <div>
              <dt>Stars</dt>
              <dd>
                {starCount} / {definition.levels * 9}
              </dd>
            </div>
            <div>
              <dt>Coins</dt>
              <dd>{save.coins}</dd>
            </div>
            {mode === "daily" && (
              <div>
                <dt>Best today</dt>
                <dd>{dailyScore.toLocaleString("en")}</dd>
              </div>
            )}
          </dl>
        </section>
      </div>

      {playsLevels && (
        <section className="zg-card">
          <div className="zg-card-head">
            <div>
              <h2>Levels</h2>
              <p className="zg-note">
                {unlock.arcade
                  ? "All arcade levels are unlocked. Lock arcade to restore progression."
                  : "Finish a level to open the next one. Each difficulty keeps its own stars."}
              </p>
            </div>
            <LockToggle scope="arcade" />
          </div>
          <div className="zg-worlds">
            {definition.worlds.map((world, w) => (
              <div key={world} className="zg-world">
                <h3>{world}</h3>
                <div className="zg-levels">
                  {Array.from({ length: perWorld }, (_, i) => {
                    const index = w * perWorld + i;
                    const open = isLevelOpen(save, difficulty, index, unlock.arcade);
                    const stars = save.stars[starKey(difficulty, index)] ?? 0;
                    return (
                      <button
                        key={index}
                        type="button"
                        disabled={!open}
                        className={`zg-level${index === level ? " is-on" : ""}`}
                        aria-pressed={index === level}
                        aria-label={`Level ${index + 1}${open ? `, ${stars} of 3 stars` : ", locked"}`}
                        onClick={() => onChoose({ level: index })}
                        onDoubleClick={() => onStart({ ...choice, level: index })}
                      >
                        <strong>{open ? index + 1 : "🔒"}</strong>
                        <Stars count={stars} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {definition.upgrades.length > 0 && (
        <section className="zg-card">
          <h2>{definition.upgradeTitle ?? "Upgrades"}</h2>
          <p className="zg-note">You have {save.coins} coins.</p>
          <ul className="zg-tiles">
            {definition.upgrades.map((upgrade) => {
              const owned = save.upgrades[upgrade.id] ?? 0;
              const cost = upgrade.costs[owned];
              return (
                <li key={upgrade.id} className="zg-tile is-earned">
                  <span className="zg-tile-icon" aria-hidden="true">
                    {upgrade.icon}
                  </span>
                  <strong>{upgrade.title}</strong>
                  <small>{upgrade.description}</small>
                  <small>
                    Level {owned} / {upgrade.costs.length}
                  </small>
                  <button
                    type="button"
                    className="zg-tool"
                    disabled={cost === undefined || save.coins < cost}
                    onClick={() => buyUpgrade(game.kind, upgrade.id, cost)}
                  >
                    {cost === undefined ? "Fully upgraded" : `Buy for ${cost} coins`}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {definition.stickers.length > 0 && (
        <section className="zg-card">
          <h2>Sticker book</h2>
          <p className="zg-note">One sticker for every level you finish, on any difficulty.</p>
          <ul className="zg-stickers">
            {definition.stickers.map((sticker, i) => {
              const earned = difficulties.some((item) => (save.stars[starKey(item.id, i)] ?? 0) > 0);
              return (
                <li key={sticker} className={earned ? "is-earned" : ""} title={`Level ${i + 1}`}>
                  <span aria-hidden="true">{earned ? sticker : "?"}</span>
                  <span className="visually-hidden">
                    Sticker {i + 1}: {earned ? "collected" : "not collected yet"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="zg-card">
        <h2>Achievements</h2>
        <ul className="zg-tiles">
          {definition.achievements.map((item) => {
            const count = Math.min(save.totals[item.total] ?? 0, item.target);
            return (
              <li key={item.id} className={`zg-tile${count >= item.target ? " is-earned" : ""}`}>
                <span className="zg-tile-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <strong>{item.title}</strong>
                <small>{item.description}</small>
                <small>
                  {count} / {item.target}
                </small>
              </li>
            );
          })}
        </ul>
      </section>

      <Link className="button button-light zg-back" href="/learn/arcade">
        ← Back to Games
      </Link>
    </div>
  );
}
