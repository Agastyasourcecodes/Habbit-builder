import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import router from "./roadmapRoutes.js";
import Roadmap from "../models/Roadmap.js";
import User from "../models/User.js";
import Note from "../models/Note.js";

test("roadmap API enforces ownership, persists day completion and undo, and converts completed plans idempotently", async () => {
  const originalFind = Roadmap.findOne;
  const originalUser = User.findById;
  const originalNote = Note.findOneAndUpdate;
  const originalDelete = Roadmap.findOneAndDelete;
  const secret = process.env.JWT_SECRET;
  const owner = new mongoose.Types.ObjectId();
  const roadmap = new Roadmap({ user: owner, title: "DSA", summary: "Practice arrays", goal: "Learn arrays", minutesPerDay: 30, steps: [{ title: "Arrays", description: "Basics", tasks: [{ text: "Read about arrays" }, { text: "Implement search" }] }] });
  let saves = 0;
  roadmap.save = async () => { saves++; return roadmap; };
  Roadmap.findOne = async (filter) => {
    assert.equal(String(filter.user), String(owner));
    return filter._id === String(roadmap._id) ? roadmap : null;
  };
  Roadmap.findOneAndDelete = async (filter) => {
    assert.equal(String(filter.user), String(owner));
    return filter._id === String(roadmap._id) ? roadmap : null;
  };
  User.findById = () => ({ select: async () => ({ _id: owner }) });
  const createdHabit = { _id: new mongoose.Types.ObjectId(), title: "DSA" };
  Note.findOneAndUpdate = async (filter, update, options) => {
    assert.equal(String(filter.user), String(owner));
    assert.equal(String(filter.sourceRoadmap), String(roadmap._id));
    assert.equal(options.upsert, true);
    assert.ok(update.$setOnInsert);
    return createdHabit;
  };
  process.env.JWT_SECRET = "test-only-secret";
  const app = express();
  app.use(express.json()); app.use("/api/roadmaps", router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/roadmaps`;
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${jwt.sign({ id: String(owner) }, process.env.JWT_SECRET)}` };
  const request = (path, method = "GET", body) => fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const toggle = (index, done) => request(`/${roadmap._id}/tasks/${roadmap.steps[0].tasks[index]._id}`, "PATCH", { done, timeZone: "Asia/Kolkata" });
  try {
    assert.equal((await fetch(`${base}/${roadmap._id}`)).status, 401);
    assert.equal((await fetch(`${base}/${roadmap._id}`, { method: "DELETE" })).status, 401);
    assert.equal((await request("/invalid-id", "DELETE")).status, 400);
    assert.equal((await request(`/${new mongoose.Types.ObjectId()}`, "DELETE")).status, 404);
    assert.equal((await request("/invalid-id")).status, 400);
    assert.equal((await request(`/${new mongoose.Types.ObjectId()}`)).status, 404);
    assert.equal((await request(`/${roadmap._id}/habit`, "POST")).status, 400);
    assert.equal((await toggle(0, true)).status, 200);
    assert.equal(roadmap.steps[0].completedDate, null);
    assert.equal((await toggle(1, true)).status, 200);
    assert.match(roadmap.steps[0].completedDate, /^\d{4}-\d{2}-\d{2}$/);
    const date = roadmap.steps[0].completedDate;
    await toggle(1, true);
    assert.equal(roadmap.steps[0].completedDate, date);
    assert.equal(saves, 2);
    const first = await (await request(`/${roadmap._id}/habit`, "POST")).json();
    const again = await (await request(`/${roadmap._id}/habit`, "POST")).json();
    assert.equal(first._id, again._id);
    await toggle(0, false);
    assert.equal(roadmap.steps[0].completedDate, null);
    assert.equal((await request(`/${roadmap._id}/extend`, "POST", { days: 7 })).status, 400);
    assert.equal((await request(`/${roadmap._id}`, "DELETE")).status, 200);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    Roadmap.findOne = originalFind; User.findById = originalUser; Note.findOneAndUpdate = originalNote;
    Roadmap.findOneAndDelete = originalDelete;
    if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret;
  }
});
