import { Link } from "react-router-dom";
import { Sprout } from "lucide-react";

export function Brand() {
  return <Link to="/" className="brand"><span className="brand-icon"><Sprout size={22} /></span><span>AI Habit Builder<span className="brand-dot">.</span></span></Link>;
}

export default function PublicHeader() {
  return <header className="public-header"><div className="public-container public-nav"><Brand /><nav aria-label="Main navigation"><a className="nav-about" href="/#how-it-works">How it works</a><Link to="/login">Log in</Link><Link to="/register" className="public-button small">Sign up</Link></nav></div></header>;
}
