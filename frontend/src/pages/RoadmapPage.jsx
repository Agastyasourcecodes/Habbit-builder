import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Check, Flag, Trophy, Sparkles, ArrowLeft } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../lib/axios";
import DeleteRoadmapButton from "../components/DeleteRoadmapButton";
import useAiUsage from "../lib/useAiUsage";
import AiUsageBanner from "../components/AiUsageBanner";

export default function RoadmapPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usage, error: usageError, refresh, exhausted } = useAiUsage();
  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [extraDays, setExtraDays] = useState(7);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api.get(`/roadmaps/${id}`).then(({ data }) => { if (active) { setRoadmap(data); setError(""); } })
      .catch(() => { if (active) setError("Could not load this roadmap. Please try again."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, retry]);
  const changeTask = async (task) => {
    setBusy(true); setError("");
    try {
      const { data } = await api.patch(`/roadmaps/${id}/tasks/${task._id}`, { done: !task.done, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      setRoadmap(data);
    } catch (err) { setError(err.response?.data?.message || "Could not save progress. Please try again."); }
    finally { setBusy(false); refresh(); }
  };
  const extend = async (event) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const { data } = await api.post(`/roadmaps/${id}/extend`, { days: Number(extraDays) }, { timeout: 110000 });
      setRoadmap(data);
    } catch (err) { setError(err.response?.data?.message || "Could not extend your plan. Please try again."); }
    finally { setBusy(false); refresh(); }
  };
  const convert = async () => {
    setBusy(true); setError("");
    try {
      const { data } = await api.post(`/roadmaps/${id}/habit`);
      navigate(`/note/${data._id}`);
    } catch (err) { setError(err.response?.data?.message || "Could not create your daily habit. Please try again."); }
    finally { setBusy(false); refresh(); }
  };
  const done = roadmap?.steps.filter((step) => step.completedDate).length || 0;
  const finished = roadmap && done === roadmap.steps.length;
  const nextStep = roadmap?.steps.findIndex((step) => !step.completedDate);
  return <div className="min-h-screen bg-base-200"><Navbar />
    <main className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6"><Link className="btn btn-ghost btn-sm" to="/start-habit"><ArrowLeft size={16} /> All roadmaps</Link>{roadmap && <DeleteRoadmapButton roadmap={roadmap} disabled={busy} onBusyChange={setBusy} onDeleted={() => navigate("/start-habit", { replace: true })} />}</div>
      <div className="mb-6"><AiUsageBanner usage={usage} error={usageError} refresh={refresh} /></div>
      {error && <div role="alert" className="alert alert-error mb-6"><span>{error}</span><button disabled={busy} className="btn btn-sm" onClick={() => { setLoading(true); setRetry((value) => value + 1); }}>Refresh</button></div>}
      {loading ? <p role="status">Loading your path…</p> : roadmap && <>
        <header className="rounded-3xl bg-base-100 border border-base-content/10 p-6 sm:p-8 mb-10"><span className="badge badge-primary badge-outline">Your personal roadmap</span><h1 className="text-3xl sm:text-4xl font-bold mt-4">{roadmap.title}</h1><p className="text-base-content/60 mt-3 max-w-2xl">{roadmap.summary}</p><div className="flex flex-wrap gap-3 text-sm mt-5"><span className="badge badge-lg">{roadmap.level}</span><span className="badge badge-lg">{roadmap.minutesPerDay} min / day</span><span className="badge badge-lg">{roadmap.steps.length} planned days</span></div><div className="flex justify-between mt-6 mb-2 text-sm"><span>{done} of {roadmap.steps.length} days completed</span><span className="text-primary">{Math.round(done / roadmap.steps.length * 100)}%</span></div><progress aria-label="Roadmap progress" className="progress progress-success w-full" value={done} max={roadmap.steps.length} /><p className="text-xs text-base-content/50 mt-3">Follow at your own pace. Finish every checkbox in a day to record it on your activity calendar. Unchecking a task removes that day’s completion.</p></header>
        <div className="space-y-0 max-w-4xl mx-auto" aria-label="Roadmap steps">
          {roadmap.steps.map((step, index) => <section key={step._id} className={`relative w-full sm:w-[82%] ${index % 2 ? "sm:ml-auto" : "sm:mr-auto"}`}>
            {index > 0 && <div aria-hidden="true" className={`h-12 w-1/2 border-primary/40 border-b-0 border-t-4 ${index % 2 ? "ml-auto border-r-4 rounded-tr-3xl" : "border-l-4 rounded-tl-3xl"}`} />}
            <div className={`relative bg-base-100 rounded-3xl p-5 sm:p-7 border-2 ${step.completedDate ? "border-success/60" : index === nextStep ? "border-primary shadow-lg shadow-primary/10" : "border-base-content/10"}`}>
              <div className="flex items-start gap-4"><div className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-bold ${step.completedDate ? "bg-success text-success-content" : "bg-primary/15 text-primary"}`}>{step.completedDate ? <Check /> : String(index + 1).padStart(2, "0")}</div><div><p className="text-xs uppercase tracking-wider text-base-content/50">Day {index + 1}{index === nextStep && " · Your next step"}</p><h2 className="text-xl font-bold mt-1">{step.title}</h2></div></div>
              <p className="text-sm text-base-content/60 mt-4">{step.description}</p>
              <ul className="mt-5 space-y-3">{step.tasks.map((task) => <li key={task._id}><label className="flex gap-3 items-start cursor-pointer"><input className="checkbox checkbox-success checkbox-sm mt-0.5 shrink-0" type="checkbox" checked={task.done} disabled={busy} onChange={() => changeTask(task)} /><span className={`text-sm ${task.done ? "line-through text-base-content/40" : ""}`}>{task.text}</span></label></li>)}</ul>
              {step.completedDate && <p className="text-success text-xs mt-5">Completed on {new Date(`${step.completedDate}T12:00:00`).toLocaleDateString()}</p>}
            </div>
          </section>)}
          <div className="flex flex-col items-center pt-8 text-primary"><div className="h-8 border-l-4 border-dotted border-primary/40 mb-4" /><Flag /><p className="mt-2 text-sm">{finished ? "You made it!" : "Your finish line is waiting"}</p></div>
        </div>
        {finished && <section aria-live="polite" className="mt-10 rounded-3xl border border-success/40 bg-success/10 p-6 sm:p-8 text-center"><Trophy className="mx-auto text-success" size={44} /><h2 className="text-3xl font-bold mt-4">Congratulations! You did it.</h2><p className="text-base-content/70 mt-3">You completed all {roadmap.steps.length} days. Keep the momentum going with a new chapter or make this part of your daily routine.</p><div className="flex flex-wrap justify-center gap-3 mt-6"><button className="btn btn-success" disabled={busy} onClick={convert}>Add to normal habits</button><Link className="btn btn-outline" to="/dashboard">See my calendar</Link></div><form className="flex flex-wrap items-end justify-center gap-3 mt-6" onSubmit={extend}><label className="form-control gap-2 text-left"><span className="text-sm">Additional days (1–30)</span><input aria-label="Additional roadmap days" type="number" min="1" max="30" required value={extraDays} onChange={(event) => setExtraDays(event.target.value)} className="input input-bordered w-40" disabled={busy} /></label><button type="submit" className="btn btn-primary" disabled={busy || exhausted}>{busy ? <span className="loading loading-spinner loading-sm" /> : <Sparkles size={18} />} Extend with AI</button></form></section>}
        {busy && <p role="status" className="text-center text-primary mt-6">Saving your next step… AI extensions can take up to 90 seconds.</p>}
      </>}
    </main>
  </div>;
}
