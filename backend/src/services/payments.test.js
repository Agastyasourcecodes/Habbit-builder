import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import mongoose from "mongoose";
import Purchase from "../models/Purchase.js";
import User from "../models/User.js";
import { validSignature, validateCapturedPayment, fulfillPayment, PLANS } from "./payments.js";

test("checkout and webhook HMAC signatures reject tampering and malformed input", () => {
  const body = Buffer.from('{"event":"payment.captured"}');
  const signature = createHmac("sha256", "test-secret").update(body).digest("hex");
  assert.equal(validSignature(body, signature, "test-secret"), true);
  assert.equal(validSignature(Buffer.from("changed"), signature, "test-secret"), false);
  assert.equal(validSignature(body, "invalid", "test-secret"), false);
  assert.equal(validSignature(body, signature, "other-secret"), false);
  assert.equal(validSignature(body, signature, undefined), false);
});
test("only captured payments with the stored order, amount and currency can grant access", () => {
  assert.equal(PLANS.credits10.amount, 19900);
  assert.equal(PLANS.unlimited.amount, 49900);
  const purchase = { orderId: "order_1", amount: 19900, currency: "INR" };
  const payment = { order_id: "order_1", amount: 19900, currency: "INR", status: "captured", captured: true, amount_refunded: 0 };
  assert.doesNotThrow(() => validateCapturedPayment(purchase, payment));
  for (const change of [{ order_id: "order_2" }, { amount: 100 }, { currency: "USD" }, { status: "authorized", captured: false }, { amount_refunded: 19900 }]) {
    assert.throws(() => validateCapturedPayment(purchase, { ...payment, ...change }));
  }
});
test("payment fulfillment scopes to the owner and callback/webhook replays grant credits only once", async () => {
  const originals = { find: Purchase.findOne, update: Purchase.findOneAndUpdate, user: User.updateOne, session: mongoose.startSession, fetch: global.fetch, key: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET };
  const purchase = { _id: "purchase", user: "owner", plan: "credits10", orderId: "order_1", amount: 19900, currency: "INR", status: "created" };
  let credits = 0;
  let unlimited = false;
  Purchase.findOne = async (filter) => filter.orderId === purchase.orderId && (!filter.user || filter.user === "owner") ? purchase : null;
  Purchase.findOneAndUpdate = async (filter, update, options) => {
    assert.ok(options.session);
    if (purchase.status !== filter.status) return null;
    Object.assign(purchase, update.$set); return purchase;
  };
  User.updateOne = async (filter, update, options) => { assert.equal(filter._id, "owner"); assert.ok(options.session); if (update.$inc) credits += update.$inc.aiCredits; if (update.$set) unlimited = update.$set.aiUnlimited; return { matchedCount: 1 }; };
  mongoose.startSession = async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} });
  global.fetch = async () => ({ ok: true, json: async () => ({ id: "pay_1", order_id: "order_1", amount: 19900, currency: "INR", status: "captured", captured: true }) });
  process.env.RAZORPAY_KEY_ID = "test-key"; process.env.RAZORPAY_KEY_SECRET = "test-secret";
  try {
    await assert.rejects(fulfillPayment("order_1", "pay_1", "other-owner"), /not found/);
    await fulfillPayment("order_1", "pay_1", "owner");
    await fulfillPayment("order_1", "pay_1", "owner");
    await fulfillPayment("order_1", "pay_1");
    assert.equal(credits, 10);
    assert.equal(purchase.status, "paid");
    purchase.status = "created";
    purchase.plan = "unlimited";
    purchase.amount = 49900;
    global.fetch = async () => ({ ok: true, json: async () => ({ id: "pay_2", order_id: "order_1", amount: 49900, currency: "INR", status: "captured", captured: true }) });
    await fulfillPayment("order_1", "pay_2", "owner");
    assert.equal(unlimited, true);
    assert.equal(credits, 10);
  } finally {
    Purchase.findOne = originals.find; Purchase.findOneAndUpdate = originals.update; User.updateOne = originals.user; mongoose.startSession = originals.session; global.fetch = originals.fetch;
    for (const [name, value] of [["RAZORPAY_KEY_ID", originals.key], ["RAZORPAY_KEY_SECRET", originals.secret]]) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
  }
});
