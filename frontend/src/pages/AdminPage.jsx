import { useEffect, useState } from "react";
import { ShieldCheck, Search, UserCheck } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../lib/axios";

const actionNames = { add_credits: "Grant AI credits", enable_unlimited: "Enable unlimited access", revoke_unlimited: "Revoke unlimited access", reset_free: "Reset free allowance" };
const money = (amount) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount / 100);

export default function AdminPage() {
  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState(null);
  const [requests, setRequests] = useState({ pending: [], admins: [] });
  const [requestReason, setRequestReason] = useState("");
  const [action, setAction] = useState("add_credits");
  const [credits, setCredits] = useState(10);
  const [reason, setReason] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/admin/access").then(async ({ data }) => {
      if (!active) return;
      setAccess(data);
      if (data.isOwner) {
        const response = await api.get("/admin/requests");
        if (active) setRequests(response.data);
      }
    }).catch((err) => { if (active) setError(err.response?.data?.message || "Could not load admin access."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  const refresh = () => setRevision((value) => value + 1);
  const fail = (err) => setError(err.response?.data?.message || "Could not complete this action. Please try again.");
  const requestAccess = async () => {
    if (access.canClaim && !window.confirm("Become the first admin? You will be the owner responsible for approving every future admin.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { data } = await api.post("/admin/request", { claimFirstAdmin: access.canClaim });
      setAccess(data); setMessage(data.isOwner ? "You are now the first admin and owner." : "Request sent. The first admin must approve your access."); refresh();
    } catch (err) { fail(err); refresh(); }
    finally { setBusy(false); }
  };
  const findUser = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage(""); setResult(null);
    try { const { data } = await api.get("/admin/users", { params: { email: email.trim() } }); setResult(data); }
    catch (err) { fail(err); }
    finally { setBusy(false); }
  };
  const updateAllowance = async (event) => {
    event.preventDefault();
    if (!window.confirm(`${actionNames[action]} for ${result.user.email}?`)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await api.post(`/admin/users/${result.user._id}/allowance`, { action, credits: Number(credits), reason });
      const { data } = await api.get("/admin/users", { params: { email: result.user.email } });
      setResult(data); setReason(""); setMessage("Account updated and recorded in the audit log.");
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  };
  const decide = async (user, decision) => {
    if (requestReason.trim().length < 3) return setError("Add a reason before changing admin access.");
    if (!window.confirm(`${decision} admin access for ${user.email}?`)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await api.post(`/admin/users/${user._id}/access`, { action: decision, reason: requestReason });
      setRequestReason(""); setMessage("Admin access updated and recorded."); refresh();
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  };
  return <div className="min-h-screen bg-base-200"><Navbar /><main className="max-w-6xl mx-auto px-4 py-10 space-y-6">
    <header><ShieldCheck className="text-primary mb-3" size={30} /><h1 className="text-3xl font-bold">{access?.isAdmin ? "Admin dashboard" : "Admin access"}</h1><p className="text-base-content/60 mt-2">{access?.isOwner ? "You are the first admin. Only you can approve other admins." : "Manage user allowances and review account activity."}</p></header>
    {error && <div role="alert" className="alert alert-error"><span>{error}</span><button className="btn btn-sm" disabled={busy} onClick={refresh}>Refresh access</button></div>}
    {message && <p role="status" className="alert alert-success">{message}</p>}
    {loading ? <p role="status">Checking access…</p> : access && !access.isAdmin ? <section className="bg-base-100 p-7 rounded-2xl border border-base-content/10 max-w-2xl"><UserCheck className="text-primary" /><h2 className="text-xl font-semibold mt-4">{access.canClaim ? "Set up the first admin" : access.requestStatus === "pending" ? "Waiting for owner approval" : "Request admin access"}</h2><p className="text-base-content/60 my-4">{access.canClaim ? "No owner has been assigned. The first person to claim this role becomes the owner and controls all future admin approvals." : access.requestStatus === "pending" ? "Your request is pending. The first admin will decide whether to grant access. Refresh this page after approval." : "Admin access requires approval from the first admin. Submit a request to get started."}</p><button className="btn btn-primary" disabled={busy || access.requestStatus === "pending"} onClick={requestAccess}>{access.canClaim ? "Become the first admin" : "Request access"}</button></section> : access?.isAdmin && <>
      {access.isOwner && <section className="bg-base-100 p-6 rounded-2xl border border-primary/20 space-y-5"><h2 className="text-xl font-semibold">Admin access requests</h2><label className="form-control gap-2"><span className="text-sm">Reason for approval, rejection, or revocation</span><input className="input input-bordered" maxLength={500} minLength={3} placeholder="Why are you changing this user's access?" value={requestReason} onChange={(event) => setRequestReason(event.target.value)} /></label>{!requests.pending.length ? <p className="text-base-content/60">No pending requests.</p> : <ul className="divide-y divide-base-content/10">{requests.pending.map((user) => <li key={user._id} className="flex flex-wrap gap-3 justify-between items-center py-3"><div><p className="font-medium">{user.name}</p><p className="text-sm text-base-content/60">{user.email}</p></div><div className="flex gap-2"><button className="btn btn-success btn-sm" disabled={busy || requestReason.trim().length < 3} onClick={() => decide(user, "approve")}>Approve</button><button className="btn btn-outline btn-sm" disabled={busy || requestReason.trim().length < 3} onClick={() => decide(user, "reject")}>Reject</button></div></li>)}</ul>}<h3 className="font-semibold pt-3">Approved admins</h3>{!requests.admins.length ? <p className="text-base-content/60">No additional admins yet.</p> : <ul className="space-y-3">{requests.admins.map((user) => <li key={user._id} className="flex flex-wrap justify-between gap-3 items-center"><span>{user.name} · {user.email}</span><button className="btn btn-error btn-outline btn-sm" disabled={busy || requestReason.trim().length < 3} onClick={() => decide(user, "revoke")}>Revoke admin</button></li>)}</ul>}</section>}
      <section className="bg-base-100 p-6 rounded-2xl border border-base-content/10"><h2 className="text-xl font-semibold mb-4">Find a user</h2><form className="flex flex-wrap gap-3" onSubmit={findUser}><label className="grow"><span className="sr-only">User email address</span><input type="email" className="input input-bordered w-full" required maxLength={254} placeholder="User's full email address" value={email} onChange={(event) => setEmail(event.target.value)} /></label><button className="btn btn-primary" disabled={busy}><Search size={17} />Find account</button></form></section>
      {result && <>
        <section className="bg-base-100 p-6 rounded-2xl border border-base-content/10"><h2 className="text-xl font-semibold">{result.user.name}</h2><p className="text-base-content/60">{result.user.email}</p><div className="grid sm:grid-cols-3 gap-3 mt-5">{[["Free generations left", result.user.usage.freeRemaining], ["Paid / granted credits", result.user.usage.credits], ["Unlimited access", result.user.usage.unlimited ? "Active" : "Inactive"]].map(([label, value]) => <div key={label} className="bg-base-200 p-4 rounded-xl"><p className="text-sm text-base-content/60">{label}</p><p className="text-2xl font-bold mt-1 text-primary">{value}</p></div>)}</div><form onSubmit={updateAllowance} className="mt-6 space-y-4"><div className="flex flex-wrap gap-4"><label className="form-control gap-2 grow"><span>Action</span><select className="select select-bordered" value={action} onChange={(event) => setAction(event.target.value)}>{Object.entries(actionNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>{action === "add_credits" && <label className="form-control gap-2"><span>Number of credits</span><input className="input input-bordered w-40" type="number" required min="1" max="10000" value={credits} onChange={(event) => setCredits(event.target.value)} /></label>}</div><label className="form-control gap-2"><span>Reason (saved in audit history)</span><textarea className="textarea textarea-bordered" required minLength={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Promotion, support correction, or testing…" /></label><button className="btn btn-primary" disabled={busy}>Apply change</button></form></section>
        <section className="bg-base-100 p-6 rounded-2xl border border-base-content/10"><h2 className="text-xl font-semibold mb-4">Recent payments</h2>{!result.purchases.length ? <p className="text-base-content/60">No payments recorded. Manual grants work without Razorpay.</p> : <ul className="divide-y divide-base-content/10">{result.purchases.map((purchase) => <li key={purchase._id} className="py-3"><p>{purchase.plan === "unlimited" ? "Lifetime unlimited" : "10 AI credits"} · {money(purchase.amount)} · {purchase.status}</p><p className="text-sm text-base-content/50">{new Date(purchase.createdAt).toLocaleString()} · {purchase.orderId}</p></li>)}</ul>}</section>
        <section className="bg-base-100 p-6 rounded-2xl border border-base-content/10"><h2 className="text-xl font-semibold mb-4">Account audit history</h2>{!result.audit.length ? <p className="text-base-content/60">No admin changes recorded.</p> : <ul className="divide-y divide-base-content/10">{result.audit.map((entry) => <li key={entry._id} className="py-4"><p className="font-semibold">{entry.action.replaceAll("_", " ")}</p><p className="text-sm mt-1">{entry.reason}</p><p className="text-xs text-base-content/50 mt-2">{entry.actor?.email || "Deleted admin"} · {new Date(entry.createdAt).toLocaleString()}</p>{entry.before && <details className="mt-2 text-sm"><summary className="cursor-pointer text-primary">View before and after</summary><pre className="overflow-x-auto bg-base-200 rounded-lg p-3 mt-2 text-xs">{JSON.stringify({ before: entry.before, after: entry.after }, null, 2)}</pre></details>}</li>)}</ul>}</section>
      </>}
    </>}
  </main></div>;
}
