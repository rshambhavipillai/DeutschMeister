import Link from "next/link";

const highlights = [
  { number: "01", title: "Learn in little loops", text: "Short lessons, active practice, and clear feedback help every new phrase stick." },
  { number: "02", title: "Hear real German", text: "Build confidence with everyday dialogues, careful listening, and guided speaking." },
  { number: "03", title: "Find your own pace", text: "A thoughtful study plan gives your goals room to fit into real life." },
];

export default function Home() {
  return (
    <main className="landing">
      <header className="landing-nav">
        <Link className="brand" href="/">
          <span className="brand-mark">D</span> DeutschMeister
        </Link>
        <nav aria-label="Main navigation">
          <a href="#method">Our method</a>
          <a href="#path">The learning path</a>
        </nav>
        <Link className="nav-signin" href="/auth">Sign in <span aria-hidden="true">↗</span></Link>
      </header>

      <section className="landing-hero">
        <div className="landing-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR GERMAN JOURNEY, MADE HUMAN</span>
          <h1>One day, you&apos;ll say <em>“Ich bin zu Hause.”</em></h1>
          <p>
            Start with your very first <i>Hallo</i>. Build German that helps
            you find your place, your people, and your next possibility.
          </p>
          <div className="landing-actions">
            <Link className="button button-dark" href="/auth">Start learning <span aria-hidden="true">→</span></Link>
            <span className="no-card">A1 to C2 · A plan that fits your day</span>
          </div>
          <div className="hero-social-proof">
            <div className="avatar-stack" aria-hidden="true"><span>A</span><span>M</span><span>L</span><span>+</span></div>
            <span>A gentle start. A wonderfully big goal.</span>
          </div>
        </div>
        <div className="landing-illustration" aria-label="Illustration of a learner practicing German greetings">
          <div className="illustration-orbit orbit-one" />
          <div className="illustration-orbit orbit-two" />
          <span className="illustration-sun" />
          <span className="illustration-leaf leaf-one" />
          <span className="illustration-leaf leaf-two" />
          <span className="speech-bubble bubble-top">Guten Morgen!</span>
          <div className="illustration-person">
            <span className="person-hair" />
            <span className="person-face"><i /><i /><b /></span>
            <span className="person-body" />
            <span className="person-arm" />
          </div>
          <span className="speech-bubble bubble-bottom">Ich heiße Mia <b>♡</b></span>
          <span className="illustration-caption">A new word is a new little world.</span>
        </div>
        <div className="hero-bottom-note"><span>01 — 12</span><span>FROM YOUR FIRST HELLO TO FLUENT CONVERSATION</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>

      <section className="promise-strip" id="method">
        <span className="promise-star" aria-hidden="true">✳</span>
        <p>Language learning is a journey, not a race. <strong>We&apos;ll help you find your rhythm.</strong></p>
        <span className="promise-note">Built for life in German</span>
      </section>

      <section className="method-section">
        <div className="section-intro">
          <span className="eyebrow">A THOUGHTFUL WAY TO LEARN</span>
          <h2>Small steps.<br /><em>Real momentum.</em></h2>
          <p>Every session brings listening, speaking, reading, and writing together—so German starts feeling like yours.</p>
        </div>
        <div className="method-list">
          {highlights.map((item) => (
            <article className="method-card" key={item.number}>
              <span className="method-number">{item.number}</span>
              <div><h3>{item.title}</h3><p>{item.text}</p></div>
              <span className="method-arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      </section>

      <section className="path-section" id="path">
        <div>
          <span className="eyebrow">THE LONG VIEW</span>
          <h2>From <em>“Hallo”</em> to <em>“Ich bin zu Hause.”</em></h2>
          <p>Goethe, telc, TestDaF, DSH—or simply feeling at home. Your reason is yours. Your next step is ready.</p>
        </div>
        <Link className="button button-light" href="/auth">Find your starting point <span aria-hidden="true">→</span></Link>
      </section>

      <footer className="landing-footer">
        <Link className="brand" href="/"><span className="brand-mark">D</span> DeutschMeister</Link>
        <span>Mit jedem Wort ein Stück Zuhause.</span>
        <span>Made for learners, one word at a time.</span>
      </footer>
    </main>
  );
}
