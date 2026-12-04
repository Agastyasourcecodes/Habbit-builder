import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, CreditCard } from "lucide-react";
import Navbar from "../components/Navbar";
import api from "../lib/axios";
import { loadRazorpay } from "../lib/razorpay";

const money = (amount) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount / 100);

export default function PricingPage() {
  const [billing, setBilling] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);
  useEffect(() => {
    let active = true;
    api.get("/billing").then(({ data }) => { if (active) setBilling(data); })
      .catch(() => { if (active) setError("Could not load billing details. Please refresh this page."); });
    return () => { active = false; };
  }, [revision]);
  const confirm = async (payment) => {
    try {
      await api.post("/billing/verify", payment);
      setMessage("Payment verified. Your AI access is ready!");
    } catch (err) { setError(err.response?.data?.message || "Confirmation was interrupted. Check payment status below before paying again."); }
    finally { setBusy(false); refresh(); }
  };
  const checkout = async (plan) => {
    setBusy(true); setError(""); setMessage("");
    try {
      await loadRazorpay();
      const { data } = await api.post("/billing/orders", { plan });
      const modal = new window.Razorpay({
        key: data.keyId, amount: data.amount, currency: data.currency, order_id: data.orderId,
        name: "AI Habit Builder", description: data.name, prefill: data.customer,
        theme: { color: "#0284c7" }, handler: confirm,
        modal: { ondismiss: () => { setBusy(false); refresh(); } },
      });
      modal.on("payment.failed", () => setError("Payment was not completed. Retry in checkout or close it and check payment status below."));
      refresh(); modal.open();
    } catch (err) { setError(err.response?.data?.message || err.message || "Could not open checkout."); setBusy(false); refresh(); }
  };
  const sync = async (orderId) => {
    setBusy(true); setError(""); setMessage("");
    try {
      await api.post(`/billing/orders/${orderId}/sync`);
      setMessage("Payment verified. Your AI access is ready!");
    } catch (err) { setError(err.response?.data?.message || "Could not check payment status. Please try again."); }
    finally { setBusy(false); refresh(); }
  };
  return <div className="min-h-screen bg-base-200"><Navbar /><main className="max-w-5xl mx-auto px-4 py-10 space-y-7">
    <header className="text-center max-w-2xl mx-auto"><CreditCard className="mx-auto text-primary mb-3" /><h1 className="text-3xl sm:text-4xl font-bold">More room for your next goal.</h1><p className="text-base-content/60 mt-3">Start with 3 free AI generations. Buy a pack when you need it, or unlock unlimited access. One-time payments. No recurring subscription.</p></header>
    {error && <div role="alert" className="alert alert-error"><span>{error}</span><button className="btn btn-sm" disabled={busy} onClick={refresh}>Refresh</button></div>}
    {message && <div role="status" className="alert alert-success">{message} <Link to="/start-habit" className="link">Build a plan</Link></div>}
    {!billing ? <p role="status" className="text-center">Loading plans…</p> : <>
      <div className="rounded-2xl bg-base-100 border border-base-content/10 p-5"><h2 className="font-semibold">Your account</h2><p className="text-primary mt-1">{billing.usage.unlimited ? "Lifetime unlimited access is active" : `${billing.usage.freeRemaining} free generations left · ${billing.usage.credits} paid credits available`}</p><p className="text-sm text-base-content/60 mt-2">Each new roadmap or AI extension counts once. Failed generations are returned to your allowance. Deleting a roadmap does not restore a generation.</p></div>
      {!billing.checkoutAvailable && <div role="status" className="alert">Payments aren’t available yet. Your current allowance and existing habits still work.</div>}
      <div className="grid md:grid-cols-3 gap-5">
        <article className="bg-base-100 rounded-3xl border border-base-content/10 p-6"><h2 className="text-lg font-semibold">Free</h2><p className="text-4xl font-bold mt-5">₹0</p><p className="text-sm text-base-content/60 mt-2">3 generations per account</p><ul className="space-y-3 my-7 text-sm">{["Personal AI roadmaps", "Habit checklists and streaks", "Activity calendar"].map((item) => <li key={item} className="flex gap-2"><Check size={18} className="text-success" />{item}</li>)}</ul><Link to="/start-habit" className="btn btn-outline w-full">Keep building</Link></article>
        {billing.plans.map((plan) => <article key={plan.id} className={`bg-base-100 rounded-3xl border p-6 ${plan.unlimited ? "border-primary" : "border-base-content/10"}`}><h2 className="text-lg font-semibold">{plan.name}</h2><p className="text-4xl font-bold mt-5">{money(plan.amount)}</p><p className="text-sm text-base-content/60 mt-2">{plan.unlimited ? "One-time · lifetime access" : "One-time · 10 additional generations"}</p><ul className="space-y-3 my-7 text-sm">{[plan.unlimited ? "Unlimited roadmaps and extensions" : "Roadmaps and extensions use credits", plan.unlimited ? "No balance to top up" : "Unused credits don’t expire", "All habit and calendar features"].map((item) => <li key={item} className="flex gap-2"><Check size={18} className="text-success" />{item}</li>)}</ul><button className={`btn w-full ${plan.unlimited ? "btn-primary" : "btn-outline"}`} disabled={busy || !billing.checkoutAvailable || billing.usage.unlimited} onClick={() => checkout(plan.id)}>{busy ? "Please wait…" : billing.usage.unlimited ? "Unlimited active" : `Buy for ${money(plan.amount)}`}</button></article>)}
      </div><p className="text-xs text-base-content/50 text-center">Checkout is handled by Razorpay. Unlimited access remains subject to short-term rate limits and AI provider availability.</p>
      {!!billing.purchases.length && <section className="bg-base-100 rounded-2xl border border-base-content/10 p-5"><h2 className="text-xl font-semibold mb-4">Recent payments</h2><ul className="divide-y divide-base-content/10">{billing.purchases.map((purchase) => <li key={purchase._id} className="py-4 flex flex-wrap gap-3 items-center justify-between"><div><p className="font-medium">{purchase.plan === "unlimited" ? "Lifetime unlimited" : "10 extra plans"} · {money(purchase.amount)}</p><p className="text-sm text-base-content/50">{new Date(purchase.createdAt).toLocaleDateString()} · {purchase.status === "paid" ? "Payment verified" : "Awaiting payment confirmation"}</p></div>{purchase.status !== "paid" && <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => sync(purchase.orderId)}>Check payment status</button>}</li>)}</ul></section>}
    </>}
  </main></div>;
}
