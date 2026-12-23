import type { ArcadeGameKind } from "../data";
import type { TrackName } from "./audio";
import type { Difficulty, GameEngine, Mode, RoundOptions, View } from "./engine";
import { JUNGLE_LEVELS, JungleJump, jungleWorlds } from "./jungle-jump";
import { CLIMB_LEVELS, climbWorlds, KeyboardJump } from "./keyboard-jump";
import { BALLOON_LEVELS, lands, LetterBalloons } from "./letter-balloons";
import { areas, PENGUIN_LEVELS, PenguinTrek } from "./penguin-trek";
import type { Achievement } from "./save";
import { TOMMY_LEVELS, TommyQ, yards } from "./tommy-q";
import { booths, TOSS_LEVELS, TypeToss } from "./type-toss";
import { BLASTER_LEVELS, sectors, WordBlaster } from "./word-blaster";

export type Upgrade = { id: string; icon: string; title: string; description: string; costs: number[] };

export type GameDefinition = {
  engine: new (view: View, options: RoundOptions) => GameEngine;
  track: TrackName;
  modes: { id: Mode; label: string; hint: string }[];
  levels: number;
  /** Names of the worlds the levels are grouped in, all the same size. */
  worlds: string[];
  howTo: string[];
  achievements: Achievement[];
  upgrades: Upgrade[];
  upgradeTitle?: string;
  shortcuts?: { keys: string[]; label: string }[];
  /** One sticker per finished level, if the game has a sticker book. */
  stickers: string[];
};

export const difficulties: { id: Difficulty; label: string; name: string }[] = [
  { id: "easy", label: "Easy", name: "Beginner" },
  { id: "medium", label: "Medium", name: "Intermediate" },
  { id: "hard", label: "Hard", name: "Advanced" },
];

const goal = (
  icon: string,
  title: string,
  description: string,
  total: string,
  target: number,
): Achievement => ({ id: `${total}-${target}`, icon, title, description, total, target });

/** Goals every game has. */
const shared = (levels: number) => [
  goal("🔥", "On Fire", "Reach a 50-key combo.", "combo", 50),
  goal("🎯", "Spotless", "Earn 3 stars on a level.", "perfect", 1),
  goal("⚡", "Quick Keys", "Play a round at 40 WPM.", "wpm", 40),
  goal("👑", "Champion", `Finish level ${levels}.`, "levels", levels),
];

export const definitions: Record<ArcadeGameKind, GameDefinition> = {
  "jungle-jump": {
    engine: JungleJump,
    track: "jungle",
    modes: [
      { id: "levels", label: "Adventure", hint: "15 levels through 5 jungles" },
      { id: "endless", label: "Endless jungle", hint: "How far can Miko get?" },
    ],
    levels: JUNGLE_LEVELS,
    worlds: jungleWorlds.map((world) => world.name),
    howTo: [
      "Type the letter or word on the next platform to make Miko jump to it.",
      "Keep moving: platforms sink when you wait too long. Three mistakes in a row and Miko slips.",
      "Red labels are enemies. Finish their word to bounce on them before they bite.",
      "Every third level the water rises. Each jump pushes it back down.",
      "Bananas and stars give points, coins are saved, and hearts bring back a life.",
    ],
    achievements: [
      goal("🐒", "First Steps", "Make 25 jumps.", "jumps", 25),
      goal("🌴", "Tree Hopper", "Make 500 jumps.", "jumps", 500),
      goal("🍌", "Banana Bunch", "Collect 50 bananas.", "bananas", 50),
      goal("🐍", "Enemy Bouncer", "Bounce on 25 enemies.", "enemies", 25),
      ...shared(JUNGLE_LEVELS),
    ],
    upgrades: [],
    stickers: [],
  },
  "word-blaster": {
    engine: WordBlaster,
    track: "space",
    modes: [
      { id: "levels", label: "Campaign", hint: "16 levels in 8 sectors" },
      { id: "endless", label: "Endless", hint: "Waves and bosses without end" },
      { id: "daily", label: "Daily challenge", hint: "The same ships for everyone, new every day" },
    ],
    levels: BLASTER_LEVELS,
    worlds: sectors.map((sector) => sector.name),
    howTo: [
      "Type the word on an enemy ship to shoot it. The first letter locks your laser on.",
      "A ship that gets through your shield costs a heart.",
      "Press Enter to set off a smart bomb that clears the screen.",
      "Glowing ships carry power-ups: ⏳ slow motion, 💖 shield repair and 💣 an extra bomb.",
      "Every second level ends with a boss. Shoot down its missiles while you type its words.",
      "Spend the coins you earn on spaceship upgrades.",
    ],
    achievements: [
      goal("🚀", "Lift-off", "Shoot down 25 ships.", "ships", 25),
      goal("🛸", "Ace Pilot", "Shoot down 500 ships.", "ships", 500),
      goal("👾", "Boss Buster", "Defeat a boss.", "bosses", 1),
      goal("💥", "Big Bang", "Use 10 smart bombs.", "bombs", 10),
      ...shared(BLASTER_LEVELS),
    ],
    upgrades: [
      { id: "hull", icon: "🛡️", title: "Stronger hull", description: "Start with one more heart.", costs: [20, 50, 100] },
      { id: "laser", icon: "🔫", title: "Chain laser", description: "Each kill also hits a letter of the next ship.", costs: [30, 70, 120] },
      { id: "bombs", icon: "💣", title: "Bomb bay", description: "Start with one more smart bomb.", costs: [15, 40, 80] },
    ],
    upgradeTitle: "Spaceship upgrades",
    stickers: [],
  },
  "keyboard-jump": {
    engine: KeyboardJump,
    track: "climb",
    modes: [
      { id: "levels", label: "Sky climb", hint: "15 levels across 5 sky worlds" },
      { id: "endless", label: "Endless tower", hint: "How high can Kibo climb?" },
    ],
    levels: CLIMB_LEVELS,
    worlds: climbWorlds.map((world) => world.name),
    howTo: [
      "Type the word on the next floating ledge above to launch Kibo upward.",
      "Keep a steady rhythm: ledges wobble if you wait too long, and three slips in a row cost a heart.",
      "Golden spring pads give bonus points and a super bounce.",
      "Every third level has rising storm clouds chasing you up — keep climbing to stay ahead!",
      "Grab coins, stars, sky gems and hearts along the way to the summit flag.",
    ],
    achievements: [
      goal("🦘", "Sky Hopper", "Climb 30 ledges.", "climbs", 30),
      goal("☁️", "Cloud Walker", "Climb 400 ledges.", "climbs", 400),
      goal("🌀", "Boing Master", "Hit 20 spring ledges.", "springs", 20),
      goal("💎", "Sky Gem Hunter", "Collect 15 sky gems.", "gems", 15),
      ...shared(CLIMB_LEVELS),
    ],
    upgrades: [],
    stickers: [],
  },
  "type-toss": {
    engine: TypeToss,
    track: "carnival",
    modes: [
      { id: "levels", label: "Carnival tour", hint: "15 levels across 5 colorful booths" },
      { id: "blitz", label: "60s blitz", hint: "Classic 60-second carnival dunk rush" },
      { id: "endless", label: "Endless midway", hint: "Keep dunking targets as fast as you can" },
      { id: "daily", label: "Daily carnival", hint: "The same targets for everyone, new every day" },
    ],
    levels: TOSS_LEVELS,
    worlds: booths.map((booth) => booth.name),
    howTo: [
      "Type the word on any gliding carnival duck, panda or jester to toss a striped beach ball and dunk it into the water.",
      "Press Backspace anytime to clear your lock and switch to a closer target.",
      "Try 60s Blitz for the classic timed dunk-tank rush, or Carnival Tour for 15 colorful levels.",
      "Watch for spinning stars and striped prize boxes for bonus points, coins and extra Super Tosses.",
      "Press Enter to launch a Prism Splash that dunks every visible target at once!",
    ],
    shortcuts: [{ keys: ["Backspace"], label: "Switch target" }],
    achievements: [
      goal("🎪", "Carnival Rookie", "Dunk 30 targets.", "dunks", 30),
      goal("🦆", "Duck Dunker", "Dunk 400 targets.", "dunks", 400),
      goal("🎁", "Prize Winner", "Hit 25 bonus targets.", "bonuses", 25),
      goal("🌈", "Prism Toss", "Use 10 Super Tosses.", "supers", 10),
      ...shared(TOSS_LEVELS),
    ],
    upgrades: [],
    stickers: [],
  },
  "tommy-q": {
    engine: TommyQ,
    track: "zombie",
    modes: [
      { id: "levels", label: "Backyard defense", hint: "15 waves across 5 yards with Zombie Kings" },
      { id: "endless", label: "Endless horde", hint: "Survive as many zombie waves as you can" },
      { id: "daily", label: "Daily siege", hint: "The same zombie horde for everyone, new every day" },
    ],
    levels: TOMMY_LEVELS,
    worlds: yards.map((yard) => yard.name),
    howTo: [
      "Use ↑ and ↓ arrow keys to line Tommy Q up with a lane, or start typing any zombie's word to auto-aim!",
      "Each letter fires a baseball. Finish the word to knock the zombie back before it reaches your fence.",
      "Conehead zombies carry longer words; runner zombies sprint fast; Zombie Kings appear every 3rd wave.",
      "Glowing zombies drop power-ups: ❄️ freeze horde, 💖 repair fence and ⚾ extra Mega Pitch.",
      "Press Enter to throw a Mega Pitch across all four lanes at once.",
    ],
    shortcuts: [{ keys: ["↑", "↓"], label: "Move lane" }],
    achievements: [
      goal("🧟", "Yard Guard", "Knock out 30 zombies.", "zombies", 30),
      goal("⚾", "All-Star Pitcher", "Knock out 500 zombies.", "zombies", 500),
      goal("🎃", "King Slayer", "Defeat a Zombie King.", "bosses", 1),
      goal("💥", "Grand Slam", "Throw 10 Mega Pitches.", "megas", 10),
      ...shared(TOMMY_LEVELS),
    ],
    upgrades: [
      { id: "fence", icon: "🛡️", title: "Stronger fence", description: "Start with one more heart.", costs: [20, 50, 100] },
      { id: "fastball", icon: "⚾", title: "Fastball", description: "Each knockout chips a letter off the next zombie.", costs: [30, 70, 120] },
      { id: "pitches", icon: "💥", title: "Pitch bag", description: "Start with one more Mega Pitch.", costs: [15, 40, 80] },
    ],
    upgradeTitle: "Backyard upgrades",
    stickers: [],
  },
  "penguin-trek": {
    engine: PenguinTrek,
    track: "penguin",
    modes: [
      { id: "levels", label: "Expedition", hint: "21 stages across 7 areas" },
      { id: "endless", label: "Endless expedition", hint: "Keep walking as long as you can" },
    ],
    levels: PENGUIN_LEVELS,
    worlds: areas.map((area) => area.name),
    howTo: [
      "Type the word under an obstacle before Pip reaches it.",
      "Pip jumps over cracks and throws snowballs at seals and icicles.",
      "Press the key above a fish, coin, flag or heart to collect it. Five fish win back a heart.",
      "The last stage of each area has a boss. Type the words on its ice balls to send them back.",
    ],
    achievements: [
      goal("🐧", "Waddle On", "Clear 25 obstacles.", "obstacles", 25),
      goal("🏔️", "Explorer", "Clear 500 obstacles.", "obstacles", 500),
      goal("🐟", "Fish Supper", "Catch 50 fish.", "fish", 50),
      goal("❄️", "Yeti Tamer", "Beat Grumble the Yeti.", "bosses", 1),
      ...shared(PENGUIN_LEVELS),
    ],
    upgrades: [],
    stickers: [],
  },
  "letter-balloons": {
    engine: LetterBalloons,
    track: "balloons",
    modes: [
      { id: "levels", label: "Levels", hint: "15 levels with 5 animal friends" },
      { id: "abc", label: "Learn the ABC", hint: "A to Z, one letter at a time" },
      { id: "free", label: "Free play", hint: "No hearts to lose, stop when you like" },
    ],
    levels: BALLOON_LEVELS,
    worlds: lands.map((land) => land.name),
    howTo: [
      "Press the key on a balloon to pop it before it floats away.",
      "Some balloons carry short words. Type every letter to pop them.",
      "Gold balloons give bonus points and coins.",
      "Rainbow balloons pop everything on the screen.",
      "Every level you finish adds a sticker to your book.",
    ],
    achievements: [
      goal("🎈", "Pop Pop Pop", "Pop 50 balloons.", "pops", 50),
      goal("🎉", "Party Time", "Pop 1,000 balloons.", "pops", 1000),
      goal("✨", "Gold Rush", "Pop 20 gold balloons.", "gold", 20),
      goal("🌈", "Over the Rainbow", "Pop 10 rainbow balloons.", "rainbows", 10),
      goal("🔤", "Alphabet Star", "Finish the ABC.", "alphabets", 1),
      ...shared(BALLOON_LEVELS),
    ],
    upgrades: [],
    stickers: ["🐰", "🦋", "🐿️", "🐼", "🦊", "🐨", "🦁", "🦒", "🐘", "🐸", "🦆", "🐢", "🦉", "🦔", "🦄"],
  },
};
