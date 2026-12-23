export type LevelId = "beginner" | "intermediate" | "pro";

export type CardArt = {
  /** Background colour of the card illustration. */
  bg: string;
  /** Colour of the big glyph / shapes. */
  fg: string;
  /** Accent colour for the decorative shapes. */
  accent: string;
  /** Short text shown large on the illustration. */
  glyph: string;
};

export type Lesson = {
  slug: string;
  level: LevelId;
  title: string;
  description: string;
  exercises: string[];
  art: CardArt;
};

export const levels: {
  id: LevelId;
  title: string;
  tagline: string;
  /** WPM needed (with 95%+ accuracy) for three stars. */
  targetWpm: number;
}[] = [
  {
    id: "beginner",
    title: "Beginner",
    tagline: "Learn where every key lives, one row at a time.",
    targetWpm: 12,
  },
  {
    id: "intermediate",
    title: "Intermediate",
    tagline: "Capitals, punctuation and numbers — real-world typing.",
    targetWpm: 22,
  },
  {
    id: "pro",
    title: "Pro",
    tagline: "Long passages, symbols and tricky words. Bring your focus.",
    targetWpm: 32,
  },
];

export const lessons: Lesson[] = [
  // ---------- Beginner ----------
  {
    slug: "keys-f-j",
    level: "beginner",
    title: "F and J",
    description: "Feel the little bumps. Your index fingers live on F and J.",
    exercises: [
      "fff jjj fff jjj",
      "fj fj jf jf fjfj",
      "f j ff jj fj jf",
      "jjf ffj jfj fjf",
      "fj jf fj jf fj jf",
    ],
    art: { bg: "#e7ffa8", fg: "#171715", accent: "#ffffff", glyph: "f j" },
  },
  {
    slug: "keys-d-k",
    level: "beginner",
    title: "D and K",
    description: "Middle fingers join in. Keep F and J under your index fingers.",
    exercises: [
      "ddd kkk ddd kkk",
      "dk kd dk kd dkdk",
      "fd jk df kj fd jk",
      "fdk jkd dkf kfj",
      "dd kk ff jj dk fj",
    ],
    art: { bg: "#c9f2e4", fg: "#0f3d3e", accent: "#ffffff", glyph: "d k" },
  },
  {
    slug: "keys-s-l",
    level: "beginner",
    title: "S and L",
    description: "Ring fingers now. Small moves, no looking down.",
    exercises: [
      "sss lll sss lll",
      "sl ls sl ls slsl",
      "sd lk ds kl sd lk",
      "fsd jlk sdf lkj",
      "ll ss kk dd jj ff",
    ],
    art: { bg: "#ffe1ec", fg: "#6b1d3a", accent: "#ffffff", glyph: "s l" },
  },
  {
    slug: "keys-a-semicolon",
    level: "beginner",
    title: "A and ;",
    description: "Little fingers finish the home row. That's all eight keys!",
    exercises: [
      "aaa ;;; aaa ;;;",
      "a; ;a a; ;a a;a;",
      "as l; sa ;l as l;",
      "asdf jkl; fdsa ;lkj",
      "a lad; a fad; a dad;",
    ],
    art: { bg: "#fff1b8", fg: "#5b4500", accent: "#ffffff", glyph: "a ;" },
  },
  {
    slug: "home-row",
    level: "beginner",
    title: "Home Row Review",
    description: "Rest your fingers on A S D F and J K L ; and stay there.",
    exercises: [
      "asdf jkl; asdf jkl;",
      "aa ss dd ff jj kk ll ;;",
      "fj dk sl a; fj dk sl a;",
      "sad dad lad fall all ask",
      "a sad lad asks dad; all fall",
    ],
    art: { bg: "#d9ff67", fg: "#171715", accent: "#ffffff", glyph: "asdf" },
  },
  {
    slug: "top-row",
    level: "beginner",
    title: "Reach the Top Row",
    description: "Stretch up to Q W E R T Y U I O P and come back home.",
    exercises: [
      "qwer uiop qwer uiop",
      "we are; you were; it is",
      "type your quote quietly",
      "write poetry or prose",
      "our tower is quite tall",
    ],
    art: { bg: "#bfe3ff", fg: "#12344f", accent: "#ffffff", glyph: "qwer" },
  },
  {
    slug: "bottom-row",
    level: "beginner",
    title: "Bottom Row Moves",
    description: "Dip down to Z X C V B N M without looking.",
    exercises: [
      "zxcv bnm, zxcv bnm,",
      "can van ban man zinc",
      "mix a cozy box of combs",
      "black cab zoom, calm van",
      "a brave zebra can amaze",
    ],
    art: { bg: "#ffd9c2", fg: "#5a2412", accent: "#ffffff", glyph: "zxcv" },
  },
  {
    slug: "first-words",
    level: "beginner",
    title: "Your First Words",
    description: "Short, common words to build a steady rhythm.",
    exercises: [
      "the and you for are with",
      "was his that she they have",
      "one all were when your can",
      "said there use each which do",
      "how their if will up other",
    ],
    art: { bg: "#efe6ff", fg: "#3c2470", accent: "#ffffff", glyph: "the" },
  },
  {
    slug: "first-sentences",
    level: "beginner",
    title: "Simple Sentences",
    description: "Put words together into calm, easy sentences.",
    exercises: [
      "the sun is warm today",
      "i like to read in the park",
      "we will walk to the shop",
      "my cat sleeps on the mat",
      "slow and steady wins the race",
    ],
    art: { bg: "#fff1b8", fg: "#5b4500", accent: "#ffffff", glyph: "abc" },
  },

  // ---------- Intermediate ----------
  {
    slug: "capital-letters",
    level: "intermediate",
    title: "Capital Letters",
    description: "Use the opposite Shift key for every capital.",
    exercises: [
      "Alice and Bob met in Paris.",
      "The River Nile flows north.",
      "Monday comes after Sunday.",
      "Jupiter is the largest planet.",
      "Keep Calm and Keep Typing.",
    ],
    art: { bg: "#2f6bff", fg: "#ffffff", accent: "#9dc0ff", glyph: "Aa" },
  },
  {
    slug: "punctuation",
    level: "intermediate",
    title: "Punctuation Practice",
    description: "Commas, periods, questions and quotes, all in flow.",
    exercises: [
      "Wait, are you ready? Yes, I am.",
      "She said, \"Let's go!\" and left.",
      "Bread, milk, eggs; that's all.",
      "It's late. Don't forget your keys!",
      "Well... maybe; maybe not.",
    ],
    art: { bg: "#ff7a59", fg: "#ffffff", accent: "#ffc2b3", glyph: "?!" },
  },
  {
    slug: "number-row",
    level: "intermediate",
    title: "Number Row",
    description: "Reach up to 1 through 0 with confidence.",
    exercises: [
      "1 2 3 4 5 6 7 8 9 0",
      "10 20 30 40 50 60 70 80 90",
      "Call 555 0199 before 6 pm.",
      "There are 365 days in 2025.",
      "Order 12 apples and 48 pears.",
    ],
    art: { bg: "#14a38b", fg: "#ffffff", accent: "#8ee6d6", glyph: "123" },
  },
  {
    slug: "short-paragraphs",
    level: "intermediate",
    title: "Short Paragraphs",
    description: "Mix everything you know into a few full sentences.",
    exercises: [
      "The morning was quiet. A few birds sang outside, and the coffee was still warm.",
      "Practice a little every day. Small steps add up to big results over time.",
      "Good typists don't rush. They stay relaxed, keep their eyes up, and trust their hands.",
    ],
    art: { bg: "#8b5cf6", fg: "#ffffff", accent: "#d4c2ff", glyph: "¶" },
  },

  // ---------- Pro ----------
  {
    slug: "symbols",
    level: "pro",
    title: "Symbols & Code",
    description: "Brackets, operators and symbols that programmers love.",
    exercises: [
      "if (a > b) { return a; }",
      "const sum = [1, 2, 3].map(n => n * 2);",
      "email@site.com #tag $9.99 50% off",
      "<div class=\"box\">Hi & bye</div>",
      "x = (y + 3) * 4 / 2 - 1; // done",
    ],
    art: { bg: "#171715", fg: "#d9ff67", accent: "#3b3b37", glyph: "{ }" },
  },
  {
    slug: "long-words",
    level: "pro",
    title: "Long Words",
    description: "Big words that test your accuracy letter by letter.",
    exercises: [
      "extraordinary responsibility",
      "communication infrastructure",
      "photosynthesis characteristics",
      "uncharacteristically enthusiastic",
      "incomprehensible miscommunication",
    ],
    art: { bg: "#2b2b28", fg: "#ffb3c7", accent: "#45453f", glyph: "xyz" },
  },
  {
    slug: "tongue-twisters",
    level: "pro",
    title: "Tongue Twisters",
    description: "Tricky repeats that trip up your fingers on purpose.",
    exercises: [
      "She sells seashells by the seashore.",
      "Peter Piper picked a peck of pickled peppers.",
      "How much wood would a woodchuck chuck?",
      "Red lorry, yellow lorry, red lorry, yellow lorry.",
      "Fuzzy Wuzzy was a bear; Fuzzy Wuzzy had no hair.",
    ],
    art: { bg: "#3a1f5c", fg: "#ffd66b", accent: "#53307f", glyph: "@#" },
  },
  {
    slug: "marathon",
    level: "pro",
    title: "Paragraph Marathon",
    description: "Long passages for endurance. Keep your pace steady.",
    exercises: [
      "Typing well is less about speed and more about rhythm. When your fingers know where to go, speed arrives on its own, like music you no longer need to read.",
      "On a clear night, far from city lights, you can see thousands of stars. Each one is a sun, many with planets of their own, spread across distances we can barely imagine.",
      "The best habits are built quietly: ten minutes today, ten minutes tomorrow. Months later, you look back and realize the hard thing has become easy.",
    ],
    art: { bg: "#0f3d3e", fg: "#9ff3d2", accent: "#1d5a5b", glyph: "42k" },
  },
];

export function lessonsForLevel(level: LevelId) {
  return lessons.filter((lesson) => lesson.level === level);
}

export function getLesson(slug: string) {
  return lessons.find((lesson) => lesson.slug === slug);
}

export function getNextLesson(slug: string) {
  const index = lessons.findIndex((lesson) => lesson.slug === slug);
  return index >= 0 ? lessons[index + 1] : undefined;
}

// ---------- Games ----------

export type ArcadeGameKind =
  | "jungle-jump"
  | "word-blaster"
  | "penguin-trek"
  | "letter-balloons"
  | "keyboard-jump"
  | "type-toss"
  | "tommy-q";

export type GameKind = ArcadeGameKind;

export type Game = {
  slug: string;
  kind: GameKind;
  level: LevelId;
  /** Slug of the lesson it comes after in the path. */
  after: string;
  title: string;
  description: string;
  scoreUnit: string;
  /** Scores needed for 2 and 3 stars (1 star for playing). */
  starScores: [number, number];
  icon: string;
};

export const games: Game[] = [
  {
    slug: "jungle-jump",
    kind: "jungle-jump",
    level: "beginner",
    after: "keys-a-semicolon",
    title: "Jungle Jump",
    description: "Type letters and words to leap from platform to platform, past snakes, crocodiles and rising water.",
    scoreUnit: "points",
    starScores: [1500, 4000],
    icon: "🐒",
  },
  {
    slug: "letter-balloons",
    kind: "letter-balloons",
    level: "beginner",
    after: "first-words",
    title: "Letter Balloons",
    description: "Press the key on each balloon to pop it. Learn the ABC and collect animal stickers.",
    scoreUnit: "points",
    starScores: [800, 2000],
    icon: "🎈",
  },
  {
    slug: "keyboard-jump",
    kind: "keyboard-jump",
    level: "intermediate",
    after: "capital-letters",
    title: "Keyboard Jump",
    description: "Type words on floating sky ledges to leap higher through clouds, canyons, springs and starlight summits.",
    scoreUnit: "points",
    starScores: [1800, 4500],
    icon: "🦘",
  },
  {
    slug: "word-blaster",
    kind: "word-blaster",
    level: "intermediate",
    after: "punctuation",
    title: "Word Blaster",
    description: "Type the words on enemy ships to shoot them down, beat the bosses and upgrade your spaceship.",
    scoreUnit: "points",
    starScores: [2000, 5000],
    icon: "🚀",
  },
  {
    slug: "type-toss",
    kind: "type-toss",
    level: "intermediate",
    after: "number-row",
    title: "Type Toss",
    description: "Toss colorful beach balls at gliding carnival ducks, pandas and prize boxes across lively turquoise and violet booths.",
    scoreUnit: "points",
    starScores: [2000, 5000],
    icon: "🎪",
  },
  {
    slug: "penguin-trek",
    kind: "penguin-trek",
    level: "pro",
    after: "long-words",
    title: "Penguin Trek",
    description: "Help Pip cross the ice: type words to jump cracks, throw snowballs and face the Yeti.",
    scoreUnit: "points",
    starScores: [2000, 5000],
    icon: "🐧",
  },
  {
    slug: "tommy-q",
    kind: "tommy-q",
    level: "pro",
    after: "tongue-twisters",
    title: "Tommy Q: Zombie Defender",
    description: "Defend the backyard fence! Move lanes with arrow keys and type words fast to pitch baseballs at incoming zombies.",
    scoreUnit: "points",
    starScores: [2500, 6000],
    icon: "🧟",
  },
];

/** Common words for the speed test. */
export const commonWords = [
  "the", "be", "to", "of", "and", "a", "in", "that", "have", "it", "for", "not",
  "on", "with", "he", "as", "you", "do", "at", "this", "but", "his", "by", "from",
  "they", "we", "say", "her", "she", "or", "an", "will", "my", "one", "all", "would",
  "there", "their", "what", "so", "up", "out", "if", "about", "who", "get", "which",
  "go", "me", "when", "make", "can", "like", "time", "no", "just", "him", "know",
  "take", "people", "into", "year", "your", "good", "some", "could", "them", "see",
  "other", "than", "then", "now", "look", "only", "come", "its", "over", "think",
  "also", "back", "after", "use", "two", "how", "our", "work", "first", "well",
  "way", "even", "new", "want", "because", "any", "these", "give", "day", "most",
  "us", "great", "small", "place", "right", "hand", "large", "show", "light", "home",
];

export function getGame(slug: string) {
  return games.find((game) => game.slug === slug);
}

export function gamesAfter(lessonSlug: string) {
  return games.filter((game) => game.after === lessonSlug);
}

export function gameKey(slug: string) {
  return `game:${slug}`;
}

/** Short original sentences for the speed test. */
export const testSentences = [
  "The best way to learn to type is a little practice every day.",
  "Keep your eyes on the screen and let your fingers find the keys.",
  "Rest your fingers on the home row and return there after every reach.",
  "A calm, steady rhythm beats a fast and messy burst every time.",
  "The old train left the station just as the sun came up.",
  "She packed a small bag, a warm coat and a book for the journey.",
  "Rain tapped on the window while the kettle began to sing.",
  "Every expert was once a beginner who decided not to give up.",
  "The market was busy with people buying fruit, bread and flowers.",
  "We walked along the river until the city lights came on.",
  "Good habits are built quietly, ten minutes at a time.",
  "The library smelled of old paper and fresh coffee.",
  "He wrote a short note, folded it twice and left it on the desk.",
  "Bright kites danced above the hill on a windy afternoon.",
  "Accuracy comes first; speed follows when your hands feel sure.",
  "The cat watched the birds from the warm spot by the window.",
  "Our team met at nine, shared ideas and made a simple plan.",
  "A quiet morning is the perfect time to practise something new.",
  "The bakery on the corner sells the best bread in town.",
  "Mistakes are fine, as long as you notice them and keep going.",
  "Clouds drifted slowly over the fields of golden wheat.",
  "Turn off the noise, sit up straight and let the words flow.",
  "The museum opens at ten and closes late on Fridays.",
  "Small steps every day add up to big changes over a year.",
  "The children laughed as the puppy chased its own tail.",
  "Please remember to save your work before you close the window.",
  "Fresh snow covered the roofs, the cars and the quiet street.",
  "A good story can take you anywhere without leaving your chair.",
  "The pilot smiled, checked the sky and began the slow descent.",
  "When in doubt, slow down a little and type each word with care.",
];
