import { createHmac, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import Purchase from "../models/Purchase.js";
import User from "../models/User.js";
import { PlanError } from "./gemini.js";

export const PLANS = Object.freeze({
  credits10: { id: "credits10", name: "10 extra plans", amount: 19900, currency: "INR", credits: 10 },
  unlimited: { id: "unlimited", name: "Lifetime unlimited", amount: 49900, currency: "INR", unlimited: true },
});
export const paymentConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export function validSignature(body, signature, secret) {
  if (!secret || typeof signature !== "string" || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
export async function razorpay(path, { method = "GET", body } = {}, fetcher = fetch) {
  if (!paymentConfigured()) throw new PlanError("Payments are not available yet. Please try again later.", 503);
  const result = await fetcher(`https://api.razorpay.com/v1/${path}`, {
    method, headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64")}` },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000),
  });
  if (!result.ok) throw new PlanError("Could not connect to Razorpay. Please try again shortly.", 502);
  return result.json();
}
export function validateCapturedPayment(purchase, payment) {
  if (payment.order_id !== purchase.orderId || payment.amount !== purchase.amount || payment.currency !== purchase.currency || payment.status !== "captured" || !payment.captured || (payment.amount_refunded || 0) > 0) {
    throw new PlanError("Payment has not been captured for this order. Please check payment status again shortly.", 409);
  }
}
export async function fulfillPayment(orderId, paymentId, userId) {
  const purchase = await Purchase.findOne({ orderId, ...(userId ? { user: userId } : {}) });
  if (!purchase) throw new PlanError("Payment order not found", 404);
  const payment = await razorpay(`payments/${encodeURIComponent(paymentId)}`);
  validateCapturedPayment(purchase, payment);
  // Both entitlement and receipt commit together; callback/webhook replays cannot grant twice.
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const claimed = await Purchase.findOneAndUpdate({ _id: purchase._id, status: "created" }, {
        $set: { status: "paid", paymentId },
      }, { new: true, session });
      if (!claimed) return;
      const update = claimed.plan === "unlimited" ? { $set: { aiUnlimited: true } } : { $inc: { aiCredits: 10 } };
      const result = await User.updateOne({ _id: claimed.user }, update, { session });
      if (result.matchedCount !== 1) throw new Error("Purchase account no longer exists");
    });
  } finally { await session.endSession(); }
}
