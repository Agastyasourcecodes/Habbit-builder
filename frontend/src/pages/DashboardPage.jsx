import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import CompletionCheckbox from "../components/CompletionCheckbox";
import api from "../lib/axios";
import { shiftDay, streaks } from "../lib/activity";
import useToday from "../lib/useToday";

const colors = ["#25312c", "#0e4429", "#006d32", "#26a641", "#39d353"];
const formatDate = (day) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

export default function DashboardPage() {
  const today = useToday();
  const [notes, setNotes] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [selected, setSelected] = useState(null);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([api.get("/notes"), api.get("/roadmaps")]).then(([noteResponse, roadmapResponse]) => {
      if (active) { setNotes(noteResponse.data); setRoadmaps(roadmapResponse.data); setError(""); }
    }).catch(() => {
      if (active) setError("Could not load your activity. Please try again.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);

  const activity = {};
  notes.forEach((note) => (note.completedDates || []).forEach((day) => {
    (activity[day] ||= []).push({ ...note, href: `/note/${note._id}` });
  }));
  roadmaps.forEach((roadmap) => roadmap.steps.forEach((step, index) => {
    if (step.completedDate) (activity[step.completedDate] ||= []).push({
      _id: step._id, title: `${roadmap.title} · Day ${index + 1}: ${step.title}`,
      content: step.tasks.map((task) => task.text).join("\n"), href: `/roadmap/${roadmap._id}`,
    });
  }));
  const { current, longest } = streaks(Object.keys(activity), today);
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const start = shiftDay(first, -new Date(`${first}T12:00:00`).getDay());
  const days = [];
  for (let day = start; day <= last; day = shiftDay(day, 1)) days.push(day);
  while (days.length % 7) days.push(shiftDay(days[days.length - 1], 1));
  const selectedDay = selected || today;
  const completedNotes = activity[selectedDay] || [];
  const yearDays = Object.keys(activity).filter((day) => day >= first && day <= last && day <= today);
  const completions = yearDays.reduce((sum, day) => sum + activity[day].length, 0);
  const earliestYear = Math.min(new Date().getFullYear(), ...notes.map((note) => new Date(note.createdAt).getFullYear()).filter(Number.isFinite), ...Object.keys(activity).map((day) => Number(day.slice(0, 4))));
  const update = (updated) => setNotes((previous) => previous.map((note) => note._id === updated._id ? updated : note));

  return <div className="min-h-screen bg-base-200">
    <Navbar />
    <main className="max-w-7xl mx-auto p-4 sm:p-8 space-y-6">
      <div><p className="text-primary text-sm uppercase tracking-widest">One day at a time</p><h1 className="text-3xl font-bold mt-2">Your habit dashboard</h1><p className="text-base-content/60 mt-2">Every green square is progress. Select a day to revisit what you did.</p></div>
      {loading ? <p role="status">Loading activity…</p> : error ? <div role="alert" className="alert alert-error"><span>{error}</span><button className="btn btn-sm" onClick={() => { setLoading(true); setRetry((value) => value + 1); }}>Retry</button></div> : <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[["Current streak", `${current} days`], ["Longest streak", `${longest} days`], ["Completed today", (activity[today] || []).length], [`Completions in ${year}`, completions]].map(([label, value]) => <div key={label} className="bg-base-100 rounded-2xl p-5 border border-base-content/10"><p className="text-sm text-base-content/60">{label}</p><p className="text-3xl font-bold text-primary mt-2">{value}</p></div>)}
        </div>
        <section className="bg-base-100 rounded-2xl p-5 sm:p-6 border border-base-content/10" aria-label="Activity calendar">
          <div className="flex flex-wrap gap-4 justify-between items-center mb-5"><h2 className="text-xl font-semibold">{yearDays.length} active days in {year}</h2><label className="flex gap-2 items-center">Year<select aria-label="Calendar year" className="select select-bordered select-sm" value={year} onChange={(event) => setYear(Number(event.target.value))}>{Array.from({ length: new Date().getFullYear() - earliestYear + 1 }, (_, index) => new Date().getFullYear() - index).map((value) => <option key={value}>{value}</option>)}</select></label></div>
          <div className="overflow-x-auto pb-3">
            <div className="w-max flex gap-2">
              <div className="grid gap-1 text-xs text-base-content/50 pt-6" style={{ gridTemplateRows: "repeat(7, 14px)" }}>{["", "Mon", "", "Wed", "", "Fri", ""].map((label, index) => <span key={index}>{label}</span>)}</div>
              <div>
                <div className="relative h-6 text-xs text-base-content/60">{days.map((day, index) => day >= first && day <= last && day.endsWith("-01") ? <span key={day} className="absolute" style={{ left: `${Math.floor(index / 7) * 18}px` }}>{new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: "short" })}</span> : null)}</div>
                <div className="grid grid-flow-col gap-1" style={{ gridTemplateRows: "repeat(7, 14px)", gridAutoColumns: "14px" }}>
                  {days.map((day) => {
                    const count = (activity[day] || []).length;
                    const outside = day < first || day > last;
                    const tooltip = `${formatDate(day)} · ${count} completed${count ? `\n${activity[day].map((note) => note.title).join("\n")}` : ""}`;
                    return <button key={day} disabled={outside || day > today} aria-label={tooltip} aria-pressed={selectedDay === day} title={tooltip} onClick={() => setSelected(day)} className={`rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${selectedDay === day ? "ring-2 ring-white" : ""}`} style={{ backgroundColor: outside ? "transparent" : colors[Math.min(count, 4)], opacity: day > today ? 0.25 : 1 }} />;
                  })}
                </div>
              </div>
            </div>
          </div>
          <div className="flex justify-end items-center gap-1 text-xs text-base-content/60 mt-3"><span className="mr-1">Less</span>{colors.map((color) => <span key={color} className="w-3 h-3 rounded-sm" style={{ backgroundColor: color }} />)}<span className="ml-1">More</span></div>
          <p className="text-xs text-base-content/50 mt-4">Dates follow your local time zone. A streak stays active if you completed a habit today or yesterday. Deleting a habit also removes its activity history.</p>
        </section>
        <section className="bg-base-100 rounded-2xl p-6 border border-base-content/10">
          <h2 className="text-xl font-semibold">{formatDate(selectedDay)}</h2><p className="text-base-content/60 mt-1">{completedNotes.length} habits completed</p>
          {completedNotes.length ? <ul className="divide-y divide-base-content/10 mt-4">{completedNotes.map((note) => <li key={note._id} className="py-4"><Link to={note.href} className="text-primary font-semibold hover:underline">✓ {note.title}</Link><p className="text-sm text-base-content/60 whitespace-pre-wrap mt-1">{note.content}</p></li>)}</ul> : <p className="py-6 text-base-content/50">No habits completed on this day.</p>}
        </section>
        <section><h2 className="text-xl font-semibold mb-4">Today’s habits</h2>{!notes.length ? <p>No habits yet. <Link to="/create" className="link link-primary">Create your first habit</Link></p> : <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">{notes.map((note) => <div key={note._id} className="bg-base-100 p-5 rounded-2xl border border-base-content/10"><Link to={`/note/${note._id}`} className="font-semibold hover:text-primary">{note.title}</Link><CompletionCheckbox note={note} onUpdate={update} /></div>)}</div>}</section>
      </>}
    </main>
  </div>;
}
