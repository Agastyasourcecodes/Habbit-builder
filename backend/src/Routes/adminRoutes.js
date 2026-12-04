import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import AdminSettings from "../models/AdminSettings.js";
import AdminAudit from "../models/AdminAudit.js";
import Purchase from "../models/Purchase.js";
import { protect } from "../middleware/authMiddleware.js";
import { adminAccess, requireAdmin, requireOwner } from "../middleware/adminMiddleware.js";
import { quotaSummary } from "../services/aiQuota.js";
import { PlanError } from "../services/gemini.js";

const router = express.Router();
router.use(protect);
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof PlanError) return res.status(error.status).json({ message: error.message });
    console.error("Admin request failed:", error.name);
    res.status(500).json({ message: "Could not complete the admin action. Please refresh and try again." });
  }
};
const transaction = async (fn) => {
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => fn(session)); }
  finally { await session.endSession(); }
};
const summary = (user) => ({ _id: user._id, name: user.name, email: user.email, role: user.role || "user", adminRequest: user.adminRequest || "none", createdAt: user.createdAt, usage: quotaSummary(user) });
const reasonValid = (reason) => typeof reason === "string" && reason.trim().length >= 3 && reason.length <= 500;

router.get("/access", wrap(async (req, res) => res.json(adminAccess(req.user, await AdminSettings.findById("admin-owner")))));
router.post("/request", wrap(async (req, res) => {
  // A unique singleton document serializes the first-owner claim across all servers.
  // No registration or login request can set a role from client-provided fields.
  if (!await AdminSettings.exists({ _id: "admin-owner" }) && req.body.claimFirstAdmin !== true) return res.status(400).json({ message: "Confirm that you want to become the first admin" });
  try {
    await transaction(async (session) => {
      const settings = await AdminSettings.findOneAndUpdate({ _id: "admin-owner" }, { $setOnInsert: { owner: req.user._id } }, { upsert: true, new: true, session });
      const access = adminAccess(req.user, settings);
      if (access.isOwner && !await AdminAudit.exists({ action: "claim_owner", actor: req.user._id }).session(session)) {
        await AdminAudit.create([{ actor: req.user._id, target: req.user._id, action: "claim_owner", reason: "Explicitly claimed first-admin ownership" }], { session });
      }
      if (access.isAdmin) return;
      const changed = await User.findOneAndUpdate({ _id: req.user._id, adminRequest: { $ne: "pending" } }, { $set: { adminRequest: "pending", adminRequestedAt: new Date() } }, { new: true, session });
      if (changed) await AdminAudit.create([{ actor: req.user._id, target: req.user._id, action: "request_admin", reason: "Requested admin access" }], { session });
    });
  } catch (error) {
    // Two simultaneous initial claims may collide on the singleton ID; the loser
    // must retry as an access request and can never become another owner.
    if (error.code === 11000) return res.status(409).json({ message: "An owner was just assigned. Refresh and request their approval." });
    throw error;
  }
  res.json(adminAccess(await User.findById(req.user._id), await AdminSettings.findById("admin-owner")));
}));
router.use(requireAdmin);
router.get("/users", wrap(async (req, res) => {
  const email = String(req.query.email || "").trim().toLowerCase();
  if (!email || email.length > 254) return res.status(400).json({ message: "Enter the user's full email address" });
  const user = await User.findOne({ email });
  if (!user) return res.status(404).json({ message: "No account found with this email" });
  const [purchases, audit] = await Promise.all([
    Purchase.find({ user: user._id }).sort({ createdAt: -1 }).limit(30),
    AdminAudit.find({ target: user._id }).sort({ createdAt: -1 }).limit(50).populate("actor", "name email"),
  ]);
  res.json({ user: summary(user), purchases, audit });
}));
router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid user ID" });
  next();
});
router.post("/users/:id/allowance", wrap(async (req, res) => {
  const { action, credits, reason } = req.body;
  if (!reasonValid(reason)) return res.status(400).json({ message: "Add a reason (3–500 characters)" });
  if (!["add_credits", "enable_unlimited", "revoke_unlimited", "reset_free"].includes(action)) return res.status(400).json({ message: "Invalid account action" });
  if (action === "add_credits" && (!Number.isInteger(credits) || credits < 1 || credits > 10000)) return res.status(400).json({ message: "Enter 1–10000 credits" });
  const user = await transaction(async (session) => {
    const before = await User.findById(req.params.id).session(session);
    if (!before) throw new PlanError("User not found", 404);
    const update = action === "add_credits" ? { $inc: { aiCredits: credits } } : action === "reset_free" ? { $set: { aiFreeUsed: 0 }, $inc: { aiFreeVersion: 1 } } : { $set: { aiUnlimited: action === "enable_unlimited" } };
    const after = await User.findByIdAndUpdate(req.params.id, update, { new: true, session, runValidators: true });
    await AdminAudit.create([{ actor: req.user._id, target: after._id, action, reason: reason.trim(), before: quotaSummary(before), after: quotaSummary(after) }], { session });
    return after;
  });
  res.json({ user: summary(user) });
}));
router.get("/requests", requireOwner, wrap(async (req, res) => {
  const [pending, admins] = await Promise.all([
    User.find({ adminRequest: "pending" }).select("name email adminRequestedAt").sort({ adminRequestedAt: 1 }).limit(100),
    User.find({ role: "admin" }).select("name email").sort({ name: 1 }).limit(100),
  ]);
  res.json({ pending, admins });
}));
router.post("/users/:id/access", requireOwner, wrap(async (req, res) => {
  const { action, reason } = req.body;
  if (!["approve", "reject", "revoke"].includes(action) || !reasonValid(reason)) return res.status(400).json({ message: "Choose a valid action and add a reason (3–500 characters)" });
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: "The first admin retains ownership" });
  await transaction(async (session) => {
    const target = await User.findById(req.params.id).session(session);
    if (!target) throw new PlanError("User not found", 404);
    if (action !== "revoke" && target.adminRequest !== "pending") throw new PlanError("This user has no pending admin request", 409);
    const before = { role: target.role, adminRequest: target.adminRequest };
    target.role = action === "approve" ? "admin" : "user";
    target.adminRequest = action === "approve" ? "approved" : "rejected";
    await target.save({ session });
    await AdminAudit.create([{ actor: req.user._id, target: target._id, action: `${action}_admin`, reason: reason.trim(), before, after: { role: target.role, adminRequest: target.adminRequest } }], { session });
  });
  res.json({ message: "Admin access updated" });
}));

export default router;
