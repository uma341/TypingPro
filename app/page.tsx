import Link from "next/link";
import PracticePanel from "./practice-panel";

const lessons = [
  {
    number: "01",
    title: "Find your home row",
    description: "Get comfortable with the keys your fingers come back to.",
    keys: ["A", "S", "D", "F", "J", "K", "L", ";"],
  },
  {
    number: "02",
    title: "Build your rhythm",
    description: "Practice common words and let your fingers find their flow.",
    keys: ["the", "and", "you", "for"],
  },
  {
    number: "03",
    title: "Type with confidence",
    description: "Bring it all together with sentences from everyday life.",
    keys: ["ready", "set", "type"],
  },
];

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle className="icon-fill" cx="18" cy="6" r="1" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 9v10M5 5v.01M10 19v-6a4 4 0 0 1 8 0v6M10 9v10" />
    </svg>
  );
}

export default function Home() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#" aria-label="TypingPro home">
          <span className="brand-mark" aria-hidden="true">
            t
          </span>
          <span>
            Typing<span className="brand-light">Pro</span>
          </span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a href="#lessons">Lessons</a>
          <a href="#how-it-works">How it works</a>
        </nav>

        <div className="header-right">
          <span className="social-label">Find us on</span>
          <a
            className="social-link"
            href="https://www.instagram.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram"
          >
            <InstagramIcon />
          </a>
          <a
            className="social-link"
            href="https://www.linkedin.com/"
            target="_blank"
            rel="noreferrer"
            aria-label="LinkedIn"
          >
            <LinkedInIcon />
          </a>
        </div>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            A better way to learn to type
          </p>
          <h1 id="hero-title">
            Less looking.
            <br />
            More <span>flow.</span>
          </h1>
          <p className="hero-description">
            Learn touch typing one small win at a time. Simple lessons, a
            little practice, and progress you can feel.
          </p>
          <div className="hero-actions">
            <Link className="button button-dark" href="/learn">
              Start typing <span aria-hidden="true">↗</span>
            </Link>
            <a className="text-link" href="#lessons">
              Explore lessons <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-note">
            <span className="note-line" />
            No account needed. Just you and the keys.
          </div>
        </div>

        <div className="hero-art" aria-label="A visual guide to touch typing">
          <div className="art-topline">
            <span>THE PRACTICE ROOM</span>
            <span>EST. 2025</span>
          </div>
          <div className="art-message">
            <span className="art-index">A LITTLE PRACTICE GOES A LONG WAY</span>
            <p>
              Let your
              <br />
              fingers <span>fly.</span>
            </p>
          </div>
          <div className="keyboard" aria-hidden="true">
            <div className="keyboard-row keyboard-row-offset">
              {["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"].map(
                (key) => (
                  <span className="key" key={key}>
                    {key}
                  </span>
                ),
              )}
            </div>
            <div className="keyboard-row">
              {["A", "S", "D", "F", "G", "H", "J", "K", "L"].map(
                (key, index) => (
                  <span
                    className={`key${index === 3 || index === 6 ? " key-home" : ""}`}
                    key={key}
                  >
                    {key}
                  </span>
                ),
              )}
            </div>
            <div className="keyboard-row keyboard-row-offset-small">
              {["Z", "X", "C", "V", "B", "N", "M"].map((key) => (
                <span className="key" key={key}>
                  {key}
                </span>
              ))}
            </div>
            <div className="keyboard-row">
              <span className="key key-space">space</span>
            </div>
          </div>
          <div className="art-bottomline">
            <span>HOME ROW IS HOME BASE</span>
            <span>01 — 03</span>
          </div>
        </div>
      </section>

      <section className="lesson-section" id="lessons">
        <div className="section-heading" id="how-it-works">
          <div>
            <p className="eyebrow">YOUR FIRST FEW STEPS</p>
            <h2>Small lessons. Real progress.</h2>
          </div>
          <p className="section-intro">
            No pressure to be perfect. Start where you are and keep showing up.
          </p>
        </div>
        <div className="lesson-grid">
          {lessons.map((lesson) => (
            <article className="lesson-card" key={lesson.number}>
              <div className="lesson-card-top">
                <span className="lesson-number">{lesson.number}</span>
                <span className="lesson-arrow" aria-hidden="true">
                  ↗
                </span>
              </div>
              <h3>{lesson.title}</h3>
              <p>{lesson.description}</p>
              <div className="lesson-keys" aria-label={`Practice ${lesson.keys.join(", ")}`}>
                {lesson.keys.map((key) => (
                  <span className="mini-key" key={key}>
                    {key}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="practice-section" id="practice">
        <div className="practice-intro">
          <p className="eyebrow eyebrow-light">YOUR DESK IS READY</p>
          <h2>
            Take it
            <br />
            one word at a time.
          </h2>
          <p>
            Settle in, find your rhythm, and try a quick practice round. Your
            only goal is to keep going.
          </p>
          <div className="practice-caption">
            <span className="caption-dot" />
            A quiet minute for you
          </div>
        </div>
        <PracticePanel />
      </section>

      <footer className="site-footer">
        <a className="brand brand-footer" href="#" aria-label="TypingPro home">
          <span className="brand-mark" aria-hidden="true">
            t
          </span>
          <span>
            Typing<span className="brand-light">Pro</span>
          </span>
        </a>
        <span className="footer-copy">A little better with every keystroke.</span>
        <div className="footer-socials">
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer">
            Instagram <span aria-hidden="true">↗</span>
          </a>
          <a href="https://www.linkedin.com/" target="_blank" rel="noreferrer">
            LinkedIn <span aria-hidden="true">↗</span>
          </a>
        </div>
      </footer>
    </main>
  );
}
