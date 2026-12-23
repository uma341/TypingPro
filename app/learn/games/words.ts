import type { Difficulty } from "./engine";

export const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

const short =
  "ant ape bag bat bay bee box bud bus cap car cat cow cub cup day den dog ear egg elf fan fin fox fun gem hat hen hug ice ink jam jar jet joy key kit leg log map mix mud net nut oak owl pan paw pen pie pig pot ram red run sky sun tap toy van vet web wig yak zip zoo".split(
    " ",
  );

const middle =
  "apple beach berry brave brick bunny camel candy chase chest climb cloud coral crane dance dream eagle earth fairy field flame flute fruit ghost giant globe grape green happy honey horse house igloo jelly juice koala kayak lemon light lucky magic mango maple melon moose music night noble ocean olive orbit otter panda paper peach pearl piano pilot plant queen quick quiet raven river robot rocky salad shell skate smile snack spark storm sugar tiger toast tower train tulip uncle unity vivid voice wagon water whale yacht young zebra".split(
    " ",
  );

const long =
  "adventure airplane alphabet backpack balloon blanket blizzard butterfly captain champion chocolate compass crystal daylight diamond dinosaur discover dolphin dragonfly elephant emerald engineer explorer festival firework friendly galaxies gardener glacier harmony harvest hurricane icicles imagine invisible journey keyboard kingdom labyrinth landscape lantern lightning marathon midnight monument mountain mystery notebook october octopus orchestra paradise penguin pineapple quality question rainbow reflect sandwich satellite snowflake starlight submarine sunshine telescope treasure triangle umbrella universe vacation velocity volcano waterfall whisper xylophone yesterday zeppelin".split(
    " ",
  );

/** Words for each difficulty. */
export const words: Record<Difficulty, string[]> = { easy: short, medium: middle, hard: long };

/** Keys in the order people usually learn them. */
export const learningKeys = ["asdfghjkl", "asdfghjklqwertyuiop", "abcdefghijklmnopqrstuvwxyz"];

/** One word and picture for every letter of the ABC mode. */
export const abcWords: [word: string, picture: string][] = [
  ["Apple", "🍎"], ["Bear", "🐻"], ["Cat", "🐱"], ["Dog", "🐶"], ["Elephant", "🐘"], ["Fish", "🐟"],
  ["Grapes", "🍇"], ["House", "🏠"], ["Ice cream", "🍦"], ["Jellyfish", "🪼"], ["Key", "🔑"], ["Lion", "🦁"],
  ["Monkey", "🐵"], ["Nest", "🪺"], ["Octopus", "🐙"], ["Penguin", "🐧"], ["Queen", "👸"], ["Rabbit", "🐰"],
  ["Sun", "☀️"], ["Tiger", "🐯"], ["Umbrella", "☂️"], ["Violin", "🎻"], ["Whale", "🐳"], ["Xylophone", "🎶"],
  ["Yarn", "🧶"], ["Zebra", "🦓"],
];
