import express from "express";
import { randomUUID } from "node:crypto";
import Purchase from "../models/Purchase.js";
import User from "../models/User.js";
import { protect } from "../middleware/authMiddleware.js";
import { quotaSummary } from "../services/aiQuota.js";
import { PlanError } from "../services/gemini.js";
import { PLANS, paymentConfigured, razorpay, validSignature, fulfillPayment } from "../services/payments.js";

const router = express.Router();
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof PlanError) return res.status(error.status).json({ message: error.message });
    console.error("Billing request failed:", error.name);
    res.status(500).json({ message: "Could not complete the payment request. Please check payment status before trying again." });
  }
};

// Mounted before express.json so the signature covers the exact bytes Razorpay sent.
export const paymentWebhook = handle(async (req, res) => {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) return res.status(503).json({ message: "Webhook not configured" });
  if (!Buffer.isBuffer(req.body) || !validSignature(req.body, req.headers["x-razorpay-signature"], process.env.RAZORPAY_WEBHOOK_SECRET)) return res.status(400).json({ message: "Invalid webhook signature" });
  let event;
  try { event = JSON.parse(req.body.toString("utf8")); } catch { return res.status(400).json({ message: "Invalid webhook payload" }); }
  if (event.event === "payment.captured") {
    const payment = event.payload?.payment?.entity;
    if (typeof payment?.order_id !== "string" || typeof payment?.id !== "string") return res.status(400).json({ message: "Missing payment details" });
    // Ignore payments belonging to other applications using this Razorpay account.
    if (await Purchase.exists({ orderId: payment.order_id })) await fulfillPayment(payment.order_id, payment.id);
  }
  res.json({ received: true });
});

router.use(protect);
router.get("/usage", handle(async (req, res) => res.json(quotaSummary(await User.findById(req.user._id)))));
router.get("/", handle(async (req, res) => {
  const user = await User.findById(req.user._id);
  const purchases = await Purchase.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
  res.json({ usage: quotaSummary(user), plans: Object.values(PLANS), checkoutAvailable: paymentConfigured(), purchases });
}));
router.post("/orders", handle(async (req, res) => {
  const plan = PLANS[req.body.plan];
  if (!plan || !Object.hasOwn(PLANS, req.body.plan)) return res.status(400).json({ message: "Choose a valid plan" });
  const user = await User.findById(req.user._id);
  if (user.aiUnlimited) return res.status(409).json({ message: "You already have unlimited access" });
  // Reuse an open order for retries and double-clicks.
  let purchase = await Purchase.findOne({ user: req.user._id, plan: plan.id, status: "created", createdAt: { $gt: new Date(Date.now() - 15 * 60000) } });
  if (!purchase) {
    const order = await razorpay("orders", { method: "POST", body: { amount: plan.amount, currency: plan.currency, receipt: randomUUID() } });
    purchase = await Purchase.create({ user: req.user._id, plan: plan.id, orderId: order.id, amount: plan.amount, currency: plan.currency });
  }
  res.json({ orderId: purchase.orderId, amount: purchase.amount, currency: purchase.currency, keyId: process.env.RAZORPAY_KEY_ID, name: plan.name, customer: { name: user.name, email: user.email } });
}));
router.post("/verify", handle(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  if (typeof orderId !== "string" || typeof paymentId !== "string" || !validSignature(`${orderId}|${paymentId}`, signature, process.env.RAZORPAY_KEY_SECRET)) return res.status(400).json({ message: "Payment verification failed" });
  await fulfillPayment(orderId, paymentId, req.user._id);
  res.json({ usage: quotaSummary(await User.findById(req.user._id)) });
}));
router.post("/orders/:orderId/sync", handle(async (req, res) => {
  const purchase = await Purchase.findOne({ orderId: req.params.orderId, user: req.user._id });
  if (!purchase) return res.status(404).json({ message: "Payment order not found" });
  const payments = await razorpay(`orders/${encodeURIComponent(purchase.orderId)}/payments`);
  const captured = payments.items?.find((payment) => payment.status === "captured");
  if (!captured) return res.status(409).json({ message: "No captured payment yet. If you paid, please check again shortly." });
  await fulfillPayment(purchase.orderId, captured.id, req.user._id);
  res.json({ usage: quotaSummary(await User.findById(req.user._id)) });
}));

export default router;
