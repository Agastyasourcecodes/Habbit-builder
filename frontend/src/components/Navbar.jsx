import { PlusIcon, LogOutIcon, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

export default function Navbar() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };
  const closeMenu = (event) => event.currentTarget.closest("details")?.removeAttribute("open");
  return (
    <header className="bg-base-300 border-b border-base-content">
      <div className="mx-auto max-w-6xl px-4 py-4">
        <div className="flex flex-wrap gap-4 items-center justify-between">
          <h1 className="text-3xl font-bold text-primary font-mono tracking-tight">AI Habit Builder</h1>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/" className="btn btn-ghost btn-sm">Habits</Link>
            <Link to="/dashboard" className="btn btn-ghost btn-sm">Dashboard</Link>
            <Link to="/start-habit" className="btn btn-secondary btn-sm">Start new habit &middot; AI</Link>
            <Link to="/create" className="btn btn-primary flex items-center gap-2"><PlusIcon size={20} /><span>New habit</span></Link>
            <button onClick={handleLogout} className="btn btn-outline flex items-center gap-2"><LogOutIcon size={18} /><span>Logout</span></button>
            <details className="relative">
              <summary className="flex size-10 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary cursor-pointer list-none hover:bg-primary/20 [&::-webkit-details-marker]:hidden" aria-label="Open profile menu" title={user?.name || "Profile"}><UserRound size={20} /></summary>
              <div className="absolute right-0 top-full mt-3 z-50 w-48 rounded-xl border border-base-content/10 bg-base-100 p-2 shadow-xl">
                <p className="px-3 py-2 text-sm font-semibold truncate border-b border-base-content/10 mb-1">{user?.name || "Your account"}</p>
                <Link to="/pricing" onClick={closeMenu} className="block rounded-lg px-3 py-2 text-sm hover:bg-base-200">Plans & billing</Link>
                <Link to="/admin" onClick={closeMenu} className="block rounded-lg px-3 py-2 text-sm hover:bg-base-200">Admin access</Link>
              </div>
            </details>
          </div>
        </div>
      </div>
    </header>
  );
}
