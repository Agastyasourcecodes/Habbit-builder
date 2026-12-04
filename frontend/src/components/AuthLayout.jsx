import { Check, Sprout } from "lucide-react";
import PublicHeader from "./PublicHeader";
import "../public.css";

export default function AuthLayout({ children }) {
  return <div className="public-site auth-site"><PublicHeader /><main className="public-container auth-grid"><aside className="auth-story"><img src="/images/habit-coding.jpg" alt="Laptop displaying code in a focused study workspace" /><div className="auth-story-shade" /><div className="auth-story-copy"><span className="auth-story-icon"><Sprout size={28} /></span><p className="eyebrow">A FRESH START, EVERY DAY</p><h1>Become the person<br />you keep imagining.</h1><p>Build a plan that feels possible.<br />Make progress that feels like you.</p><div className="auth-benefits"><span><Check size={16} /> Personal AI roadmaps</span><span><Check size={16} /> Daily checklists & streaks</span><span><Check size={16} /> Every small win, remembered</span></div></div></aside><section className="auth-form">{children}<p className="auth-note">One goal. A little consistency. A new beginning.</p></section></main><footer className="public-container auth-footer">AI Habit Builder · Small steps. Lasting habits.</footer></div>;
}
