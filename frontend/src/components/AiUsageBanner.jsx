import { Link } from "react-router-dom";

export default function AiUsageBanner({ usage, error, refresh }) {
  return <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 flex flex-wrap items-center justify-between gap-3">
    <div>{error ? <p>Could not load AI usage. <button className="link" onClick={refresh}>Retry</button></p> : !usage ? <p role="status">Loading AI allowance…</p> : <><p className="font-semibold">{usage.unlimited ? "Lifetime unlimited AI access" : `${usage.freeRemaining} free generations left · ${usage.credits} paid credits`}</p><p className="text-sm text-base-content/60 mt-1">New roadmaps and extensions each use one generation. Failed attempts don’t count.</p></>}</div>
    <Link to="/pricing" className="btn btn-primary btn-sm">{usage?.unlimited ? "Billing" : "Get more plans"}</Link>
  </div>;
}
