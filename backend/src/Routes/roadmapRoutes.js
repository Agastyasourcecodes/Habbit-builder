import express from "express";
import mongoose from "mongoose";
import Roadmap from "../models/Roadmap.js";
import Note from "../models/Note.js";
import { protect } from "../middleware/authMiddleware.js";
import { generatePlan, PlanError } from "../services/gemini.js";
import { withAiQuota } from "../services/aiQuota.js";

const router = express.Router();
router.use(protect);
const requests = new Map();
// Bound paid AI calls per account. In-flight requests are also serialized per account.
const aiLimit = (req, res, next) => {
  const now = Date.now();
  for (const [key, entry] of requests) if (!entry.busy && now - entry.start > 60000) requests.delete(key);
  const key = String(req.user._id);
  const entry = requests.get(key) || { start: now, count: 0, busy: false };
  if (entry.busy || entry.count >= 3) return res.status(429).json({ message: "Please wait a minute before generating another plan." });
  entry.count++; entry.busy = true; requests.set(key, entry);
  res.once("finish", () => { entry.busy = false; });
  next();
};
const handle = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof PlanError) return res.status(error.status).json({ message: error.message });
    if (error.name === "VersionError") return res.status(409).json({ message: "This roadmap changed in another tab. Refresh and try again." });
    console.error("Roadmap request failed:", error.name);
    res.status(500).json({ message: "Could not save your roadmap. Please try again." });
  }
};
const find = (req) => Roadmap.findOne({ _id: req.params.id, user: req.user._id });
const allDone = (roadmap) => roadmap.steps.length > 0 && roadmap.steps.every((step) => step.tasks.every((task) => task.done));
const validDays = (days) => Number.isInteger(days) && days >= 1 && days <= 30;

router.get("/", handle(async (req, res) => res.json(await Roadmap.find({ user: req.user._id }).sort({ createdAt: -1 }))));
router.post("/", aiLimit, handle(async (req, res) => {
  const { goal, days, level = "Beginner", minutesPerDay = 30 } = req.body;
  if (typeof goal !== "string" || goal.trim().length < 5 || goal.length > 2000 || !validDays(days) || !["Beginner", "Intermediate", "Advanced"].includes(level) || !Number.isInteger(minutesPerDay) || minutesPerDay < 5 || minutesPerDay > 240) {
    return res.status(400).json({ message: "Enter a goal (5–2000 characters), 1–30 days, an experience level, and 5–240 minutes per day." });
  }
  const roadmap = await withAiQuota(req.user._id, async () => {
    const plan = await generatePlan({ goal: goal.trim(), days, level, minutesPerDay });
    return Roadmap.create({ ...plan, goal: goal.trim(), level, minutesPerDay, user: req.user._id });
  });
  res.status(201).json(roadmap);
}));
router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid roadmap ID" });
  next();
});
router.get("/:id", handle(async (req, res) => {
  const roadmap = await find(req);
  if (!roadmap) return res.status(404).json({ message: "Roadmap not found" });
  res.json(roadmap);
}));
router.delete("/:id", handle(async (req, res) => {
  const roadmap = await Roadmap.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!roadmap) return res.status(404).json({ message: "Roadmap not found" });
  res.json({ message: "Roadmap deleted" });
}));
router.patch("/:id/tasks/:taskId", handle(async (req, res) => {
  const { done, timeZone } = req.body;
  if (typeof done !== "boolean" || typeof timeZone !== "string") return res.status(400).json({ message: "Completion and time zone are required" });
  let date;
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const part = (type) => parts.find((item) => item.type === type).value;
    date = `${part("year")}-${part("month")}-${part("day")}`;
  } catch { return res.status(400).json({ message: "Invalid time zone" }); }
  const roadmap = await find(req);
  if (!roadmap) return res.status(404).json({ message: "Roadmap not found" });
  const step = roadmap.steps.find((item) => item.tasks.some((task) => String(task._id) === req.params.taskId));
  if (!step) return res.status(404).json({ message: "Checklist item not found" });
  const task = step.tasks.id(req.params.taskId);
  if (task.done !== done) {
    task.done = done;
    step.completedDate = step.tasks.every((item) => item.done) ? date : null;
    await roadmap.save();
  }
  res.json(roadmap);
}));
router.post("/:id/extend", aiLimit, handle(async (req, res) => {
  const { days } = req.body;
  if (!validDays(days)) return res.status(400).json({ message: "Choose 1–30 additional days" });
  const roadmap = await find(req);
  if (!roadmap) return res.status(404).json({ message: "Roadmap not found" });
  if (!allDone(roadmap)) return res.status(400).json({ message: "Finish this roadmap before extending it" });
  if (roadmap.steps.length + days > 180) return res.status(400).json({ message: "Roadmaps can contain up to 180 days. Start a new roadmap to continue." });
  await withAiQuota(req.user._id, async () => {
    const plan = await generatePlan({ goal: roadmap.goal, days, level: roadmap.level, minutesPerDay: roadmap.minutesPerDay, previous: roadmap.steps.map((step) => step.title) });
    roadmap.steps.push(...plan.steps);
    await roadmap.save();
  });
  res.json(roadmap);
}));
router.post("/:id/habit", handle(async (req, res) => {
  const roadmap = await find(req);
  if (!roadmap) return res.status(404).json({ message: "Roadmap not found" });
  if (!allDone(roadmap)) return res.status(400).json({ message: "Finish this roadmap before adding it to normal habits" });
  const note = await Note.findOneAndUpdate({ user: req.user._id, sourceRoadmap: roadmap._id }, {
    $setOnInsert: { title: roadmap.title, content: `${roadmap.summary}\n\nDaily practice: ${roadmap.goal}\nTime budget: ${roadmap.minutesPerDay} minutes.`, completedDates: [] },
  }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  res.json(note);
}));

export default router;
