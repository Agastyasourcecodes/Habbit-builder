import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight, Map } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../lib/axios";
import DeleteRoadmapButton from "../components/DeleteRoadmapButton";
import useAiUsage from "../lib/useAiUsage";
import AiUsageBanner from "../components/AiUsageBanner";

const examples = [
  ["Build a gym routine", "Build a sustainable gym routine for strength and consistency. I have access to basic gym equipment."],
  ["Learn DSA", "Learn data structures and algorithms with practical coding exercises and revision."],
  ["Start reading", "Build a daily reading habit and learn to reflect on what I read."],
];

export default function StartHabitPage() {
  const navigate = useNavigate();
  const { usage, error: usageError, refresh, exhausted } = useAiUsage();
  const [goal, setGoal] = useState(() => sessionStorage.getItem("habitGoal") || "");
  const [days, setDays] = useState(14);
  const [minutes, setMinutes] = useState(30);
  const [level, setLevel] = useState("Beginner");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api.get("/roadmaps").then(({ data }) => { if (active) { setRoadmaps(data); setLoadError(false); } })
      .catch(() => { if (active) setLoadError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  const generate = async (event) => {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { data } = await api.post("/roadmaps", { goal, days: Number(days), level, minutesPerDay: Number(minutes) }, { timeout: 110000 });
      sessionStorage.removeItem("habitGoal");
      navigate(`/roadmap/${data._id}`);
    } catch (err) {
      setError(err.response?.data?.message || "Could not generate your roadmap. Please try again.");
    } finally { setBusy(false); refresh(); }
  };
  return <div className="min-h-screen bg-base-200">
    <Navbar />
    <main className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      <header className="max-w-2xl"><span className="badge badge-primary badge-outline gap-2 p-3"><Sparkles size={14} /> Powered by Gemini</span><h1 className="text-4xl sm:text-5xl font-bold mt-5 leading-tight">A big goal.<br /><span className="text-primary">Small steps, every day.</span></h1><p className="text-base-content/60 mt-4 text-lg">Tell us what you want to build. Get a personal roadmap with a clear checklist for every day.</p></header>
      <AiUsageBanner usage={usage} error={usageError} refresh={refresh} />
      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={generate} className="lg:col-span-2 bg-base-100 border border-base-content/10 rounded-3xl p-6 sm:p-8 space-y-6">
          <fieldset disabled={busy} className="space-y-6">
            <label className="form-control gap-2"><span className="font-semibold">What would you like to achieve?</span><textarea className="textarea textarea-bordered min-h-32 text-base" placeholder="I want to learn DSA from scratch, with coding practice and weekly revision…" required minLength={5} maxLength={2000} value={goal} onChange={(event) => setGoal(event.target.value)} /></label>
            <div className="flex flex-wrap gap-2">{examples.map(([label, prompt]) => <button key={label} type="button" className="btn btn-sm btn-outline rounded-full" onClick={() => setGoal(prompt)}>{label}</button>)}</div>
            <div className="grid sm:grid-cols-3 gap-4">
              <label className="form-control gap-2"><span>Number of days</span><input type="number" min="1" max="30" required className="input input-bordered w-full" value={days} onChange={(event) => setDays(event.target.value)} /></label>
              <label className="form-control gap-2"><span>Minutes per day</span><input type="number" min="5" max="240" required className="input input-bordered w-full" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
              <label className="form-control gap-2"><span>Experience</span><select className="select select-bordered w-full" value={level} onChange={(event) => setLevel(event.target.value)}>{["Beginner", "Intermediate", "Advanced"].map((value) => <option key={value}>{value}</option>)}</select></label>
            </div>
            {error && <div role="alert" className="alert alert-error">{error}</div>}
            <button className="btn btn-primary w-full sm:w-auto" type="submit" disabled={exhausted}>{busy ? <><span className="loading loading-spinner loading-sm" /> Designing your roadmap…</> : <><Sparkles size={18} /> Create my roadmap</>}</button>
          </fieldset>
          <p className="text-xs text-base-content/50" role={busy ? "status" : undefined}>{busy ? "Your plan may take up to 90 seconds. Keep this page open." : "Your goal and preferences are sent to Gemini to create this plan. Start with up to 30 days and extend later."}</p>
        </form>
        <aside className="rounded-3xl p-7 border border-primary/20 bg-primary/5 space-y-7"><Map className="text-primary" size={32} /><h2 className="font-bold text-xl">Your path to consistency</h2>{[["01", "Make it personal", "A plan built around your goal and time."], ["02", "Follow the path", "Tick off small tasks, one day at a time."], ["03", "Keep the momentum", "Celebrate, extend, or make it a daily habit."]].map(([number, title, detail]) => <div key={number}><span className="text-primary font-mono text-sm">{number}</span><h3 className="font-semibold mt-1">{title}</h3><p className="text-sm text-base-content/60 mt-1">{detail}</p></div>)}</aside>
      </div>
      <section><h2 className="text-2xl font-bold mb-5">Your roadmaps</h2>
        {loading ? <p role="status">Loading roadmaps…</p> : loadError ? <div role="alert">Could not load roadmaps. <button className="btn btn-sm" onClick={() => { setLoading(true); setRetry((value) => value + 1); }}>Retry</button></div> : !roadmaps.length ? <p className="text-base-content/60">Your first adventure starts above.</p> : <div className="grid md:grid-cols-2 gap-4">{roadmaps.map((roadmap) => {
          const done = roadmap.steps.filter((step) => step.completedDate).length;
          return <article key={roadmap._id} className="bg-base-100 rounded-2xl p-6 border border-base-content/10 hover:border-primary/50 transition-colors"><Link to={`/roadmap/${roadmap._id}`} className="block"><div className="flex justify-between gap-4"><h3 className="font-bold text-lg">{roadmap.title}</h3><ArrowRight className="text-primary shrink-0" /></div><p className="text-sm text-base-content/60 mt-2 line-clamp-2">{roadmap.summary}</p><progress className="progress progress-success w-full mt-5" value={done} max={roadmap.steps.length} /><p className="text-sm mt-2">{done} / {roadmap.steps.length} days completed {done === roadmap.steps.length && "· Finished!"}</p></Link><div className="mt-4 border-t border-base-content/10 pt-3"><DeleteRoadmapButton roadmap={roadmap} onDeleted={(id) => setRoadmaps((previous) => previous.filter((item) => item._id !== id))} /></div></article>;
        })}</div>}
      </section>
    </main>
  </div>;
}
