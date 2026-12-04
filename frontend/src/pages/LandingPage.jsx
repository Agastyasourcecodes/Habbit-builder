import { createElement, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, Check, Dumbbell, Code2, BookOpen, Flower2, Route, Flame, CalendarDays, Sprout } from "lucide-react";
import PublicHeader, { Brand } from "../components/PublicHeader";
import "../public.css";

const categories = [
  { name: "Gym", Icon: Dumbbell, goal: "I want to start going to the gym", title: "14-day gym roadmap", steps: ["Learn the basic movements", "Try a light full-body workout", "Recover and build mobility"] },
  { name: "DSA", Icon: Code2, goal: "I want to learn data structures and algorithms", title: "14-day DSA roadmap", steps: ["Understand arrays and complexity", "Practice searching and sorting", "Solve your first stack problems"] },
  { name: "Reading", Icon: BookOpen, goal: "I want to build a daily reading habit", title: "14-day reading roadmap", steps: ["Choose a book and a reading spot", "Read for 15 focused minutes", "Write down your favorite idea"] },
  { name: "Meditation", Icon: Flower2, goal: "I want to start meditating every day", title: "14-day meditation roadmap", steps: ["Find a quiet space and breathe", "Try a five-minute body scan", "Build a mindful morning ritual"] },
];

export default function LandingPage() {
  const [category, setCategory] = useState(0);
  const [goal, setGoal] = useState(categories[0].goal);
  const navigate = useNavigate();
  const preview = categories[category];
  const start = (event) => {
    event.preventDefault();
    sessionStorage.setItem("habitGoal", goal.trim());
    navigate("/register");
  };
  return <div className="public-site"><PublicHeader />
    <main>
      <section className="public-container landing-hero">
        <div className="hero-copy"><h1>Big goals.<br />Small steps.<br /><span>Real change.</span></h1><p className="hero-description">Turn any goal into a daily habit. Tell AI what you’re working toward and get a step-by-step roadmap that fits your life.</p>
          <form className="goal-form" onSubmit={start}><label htmlFor="landing-goal" className="sr-only">What habit would you like to build?</label><Sparkles size={20} aria-hidden="true" /><input id="landing-goal" required minLength={5} maxLength={2000} value={goal} onChange={(event) => setGoal(event.target.value)} /><button type="submit" className="public-button">Build my plan</button></form>
          <div className="goal-categories" aria-label="Try a goal">{categories.map(({ name, Icon: icon, goal: prompt }, index) => <button type="button" key={name} aria-pressed={category === index} onClick={() => { setCategory(index); setGoal(prompt); }}>{createElement(icon, { size: 15 })}{name}</button>)}</div>
          <p className="hero-footnote"><Check size={15} /> Your pace. Your goals. Your next chapter.</p>
        </div>
        <div className="hero-visual"><img className="hero-photo" src="/images/habit-training.jpg" alt="Athlete preparing to lift a barbell in a gym" fetchPriority="high" />
          <div className="preview-card"><div className="preview-heading"><div className="preview-icon"><Route size={19} /></div><div><span className="preview-kicker">A glimpse of your next chapter</span><h2>{preview.title}</h2></div><span className="demo-label">Preview</span></div><div className="preview-progress"><span /><span /><span /><span /><span /></div><div className="preview-steps">{preview.steps.map((title, index) => <div className="preview-step" key={title}><span className={`preview-check ${index === 0 ? "checked" : ""}`}>{index === 0 && <Check size={12} />}</span><div><span className="day-label">Day {index + 1}</span><p>{title}</p></div></div>)}</div><div className="preview-bottom"><Flame size={15} /> One small win at a time.</div></div>
        </div>
      </section>
      <section id="how-it-works" className="how-section"><div className="public-container"><div className="section-heading"><span className="eyebrow">LESS OVERTHINKING. MORE DOING.</span><h2>A clear path from “someday” to day one.</h2></div><div className="how-grid">{[[Sparkles, "Tell us your goal", "A gym routine, a coding journey, a calmer morning. Start with what matters to you."], [Route, "Find your daily rhythm", "Get an AI roadmap with practical checklists, tailored to your time and experience."], [Sprout, "Watch consistency grow", "Check off your steps, build your streak, and see every small win add up."]].map(([icon, title, description]) => <article key={title}><span className="feature-icon">{createElement(icon, { size: 23 })}</span><h3>{title}</h3><p>{description}</p></article>)}</div></div></section>
      <section className="public-container coding-section">
        <img src="/images/habit-coding.jpg" alt="Laptop displaying code in a focused study workspace" loading="lazy" />
        <div className="coding-copy"><span className="eyebrow">MAKE TIME TO LEARN</span><h2>A little practice.<br />A stronger skill set.</h2><p>Working through DSA or learning to code? Break the subject into daily topics, make time for practice, and keep track of what you?ve learned.</p><Link to="/register" className="public-button" onClick={() => sessionStorage.setItem("habitGoal", categories[1].goal)}>Start a coding plan</Link></div>
      </section>
      <section className="public-container tools-section"><div className="section-heading"><span className="eyebrow">BUILT FOR THE LONG RUN</span><h2>Everything you need to keep going.</h2></div><div className="tools-grid">
        <article className="tool-card roadmap-tool"><div className="tool-art path-art" aria-hidden="true"><span className="path-node"><Check size={17} /></span><span className="path-dash" /><span className="path-node"><Check size={17} /></span><span className="path-dash" /><span className="path-node outline"><FlagIcon /></span></div><h3>AI roadmaps</h3><p>Trade the blank page for an actionable plan. One day, one checklist, one step closer.</p></article>
        <article className="tool-card"><div className="tool-art streak-art" aria-hidden="true"><Flame size={42} /><span>Keep showing up.</span><div>{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <i key={index} className={index < 5 ? "active" : ""}>{index < 5 ? <Check size={12} /> : day}</i>)}</div></div><h3>Streak tracking</h3><p>Build momentum with daily check-ins and a personal best worth coming back for.</p></article>
        <article className="tool-card"><div className="tool-art calendar-art" aria-hidden="true"><div className="mini-calendar-title"><CalendarDays size={16} /> A little better, every day</div><div className="mini-calendar">{Array.from({ length: 70 }, (_, index) => <i key={index} style={{ background: ["#e6ede8", "#c3e4ce", "#89c79e", "#3e9363", "#176e44"][(index * 7 + Math.floor(index / 5)) % 5] }} />)}</div></div><h3>Your progress, at a glance</h3><p>A calendar of everything you’ve done. Click any day to revisit the work behind it.</p></article>
      </div></section>
      <section className="public-container"><div className="landing-cta"><div><span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h2>Make today your day one.</h2><p>You bring the goal. We’ll help you find the way.</p></div><Link to="/register" className="public-button">Sign up free</Link></div></section>
    </main><footer className="public-container public-footer"><Brand /><span>Small steps. Lasting habits.</span><Link to="/login">Already a member? Log in</Link></footer>
  </div>;
}

function FlagIcon() { return <Route size={17} />; }
