import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import router from "./adminRoutes.js";
import User from "../models/User.js";
import AdminSettings from "../models/AdminSettings.js";
import AdminAudit from "../models/AdminAudit.js";
import { adminAccess } from "../middleware/adminMiddleware.js";

test("owner identity comes from the singleton and cannot be supplied by client fields", () => {
  assert.equal(adminAccess({ _id: "one", role: "user" }, null).canClaim, true);
  assert.equal(adminAccess({ _id: "one", role: "user" }, { owner: "one" }).isOwner, true);
  assert.equal(adminAccess({ _id: "two", role: "admin" }, { owner: "one" }).isOwner, false);
  assert.equal(adminAccess({ _id: "two", role: "user" }, { owner: "one" }).isAdmin, false);
});

test("first explicit claim owns approvals, later users need approval, and grants are audited", async () => {
  const first = String(new mongoose.Types.ObjectId());
  const second = String(new mongoose.Types.ObjectId());
  const third = String(new mongoose.Types.ObjectId());
  const users = new Map([first, second, third].map((id, index) => [id, { _id: id, name: `User ${index}`, email: `user${index}@example.com`, role: "user", adminRequest: "none", aiFreeUsed: 3, aiCredits: 0 }]));
  let settings = null;
  const audit = [];
  const originals = [];
  const patch = (object, method, value) => { originals.push([object, method, object[method]]); object[method] = value; };
  const query = (value) => {
    const promise = Promise.resolve(value);
    for (const method of ["select", "session", "sort", "limit", "populate"]) promise[method] = () => promise;
    return promise;
  };
  const doc = (id) => {
    if (!users.has(String(id))) return null;
    const user = { ...users.get(String(id)) };
    Object.defineProperty(user, "save", { value: async () => { users.set(String(id), { ...user }); return user; } });
    return user;
  };
  patch(User, "findById", (id) => query(doc(id)));
  patch(User, "findOneAndUpdate", async (filter, update) => {
    const user = users.get(String(filter._id));
    if (user.adminRequest === "pending") return null;
    Object.assign(user, update.$set); return doc(filter._id);
  });
  patch(User, "findByIdAndUpdate", async (id, update, options) => {
    assert.ok(options.session);
    const user = users.get(String(id));
    if (update.$set) Object.assign(user, update.$set);
    if (update.$inc) for (const [key, amount] of Object.entries(update.$inc)) user[key] = (user[key] || 0) + amount;
    return doc(id);
  });
  patch(User, "find", (filter) => query([...users.values()].filter((user) => filter.role ? user.role === filter.role : user.adminRequest === filter.adminRequest)));
  patch(AdminSettings, "exists", () => query(settings));
  patch(AdminSettings, "findById", () => query(settings));
  patch(AdminSettings, "findOneAndUpdate", async (filter, update, options) => {
    assert.equal(filter._id, "admin-owner"); assert.equal(options.upsert, true);
    settings ||= { owner: String(update.$setOnInsert.owner) };
    return settings;
  });
  patch(AdminAudit, "exists", (filter) => query(audit.find((entry) => entry.action === filter.action && String(entry.actor) === String(filter.actor)) || null));
  patch(AdminAudit, "create", async (entries, options) => { assert.ok(options.session); audit.push(...entries); });
  patch(mongoose, "startSession", async () => ({ withTransaction: (fn) => fn(), endSession: async () => {} }));
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-admin-secret";
  const app = express(); app.use(express.json()); app.use("/api/admin", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/admin`;
  const request = (actor, path, body, method = "POST") => fetch(base + path, {
    method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt.sign({ id: actor }, process.env.JWT_SECRET)}` },
    body: method === "GET" ? undefined : JSON.stringify(body || {}),
  });
  try {
    assert.equal((await fetch(`${base}/access`)).status, 401);
    assert.equal((await request(first, "/request", {})).status, 400);
    assert.equal(settings, null);
    const claimed = await (await request(first, "/request", { claimFirstAdmin: true })).json();
    assert.equal(claimed.isOwner, true);
    assert.equal(settings.owner, first);
    assert.ok(audit.some((entry) => entry.action === "claim_owner"));
    const pending = await (await request(second, "/request", { claimFirstAdmin: true, role: "admin" })).json();
    assert.equal(pending.isAdmin, false);
    assert.equal(users.get(second).adminRequest, "pending");
    assert.equal(settings.owner, first);
    assert.equal((await request(second, `/users/${second}/allowance`, { action: "enable_unlimited", reason: "Self promotion" })).status, 403);
    assert.equal((await request(second, `/users/${third}/access`, { action: "approve", reason: "Not the owner" })).status, 403);
    assert.equal((await request(first, `/users/${second}/access`, { action: "approve", reason: "Trusted support admin" })).status, 200);
    assert.equal(users.get(second).role, "admin");
    assert.equal((await request(second, "/requests", undefined, "GET")).status, 403);
    assert.equal((await request(second, `/users/${third}/allowance`, { action: "add_credits", credits: -1, reason: "Invalid amount" })).status, 400);
    assert.equal((await request(second, `/users/${third}/allowance`, { action: "add_credits", credits: 10, reason: "Promotion campaign" })).status, 200);
    assert.equal(users.get(third).aiCredits, 10);
    assert.equal(audit.at(-1).after.credits, 10);
    assert.equal((await request(second, `/users/${third}/allowance`, { action: "reset_free", reason: "Support reset" })).status, 200);
    assert.equal(users.get(third).aiFreeUsed, 0);
    assert.equal(users.get(third).aiFreeVersion, 1);
    assert.equal((await request(first, `/users/${first}/access`, { action: "revoke", reason: "Remove owner" })).status, 400);
    assert.equal((await request(first, `/users/${second}/access`, { action: "revoke", reason: "Support role ended" })).status, 200);
    assert.equal((await request(second, `/users/${third}/allowance`, { action: "enable_unlimited", reason: "Stale admin session" })).status, 403);
  } finally {
    server.closeAllConnections(); await new Promise((resolve) => server.close(resolve));
    for (const [object, method, original] of originals) object[method] = original;
    if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret;
  }
});
