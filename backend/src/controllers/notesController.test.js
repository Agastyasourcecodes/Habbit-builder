import { test } from "node:test";
import assert from "node:assert/strict";
import Note from "../models/Note.js";
import { setNoteCompletion } from "./notesController.js";

test("completion validates input, scopes writes to the owner and uses atomic daily updates", async () => {
  const original = Note.findOneAndUpdate;
  const id = "507f1f77bcf86cd799439011";
  let calls = 0;
  let lastUpdate;
  Note.findOneAndUpdate = async (filter, update) => {
    calls++;
    assert.deepEqual(filter, { _id: id, user: "owner" });
    lastUpdate = update;
    return { _id: id };
  };
  const res = { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  const req = { params: { id }, user: { _id: "owner" }, body: { completed: true, timeZone: "Asia/Kolkata" } };
  try {
    await setNoteCompletion(req, res);
    assert.equal(calls, 1);
    const expected = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    assert.equal(lastUpdate.$addToSet.completedDates, expected);
    req.body.completed = false;
    await setNoteCompletion(req, res);
    assert.equal(lastUpdate.$pull.completedDates, expected);
    req.body.timeZone = "invalid-zone";
    await setNoteCompletion(req, res);
    assert.equal(res.code, 400);
    req.body = { completed: "true", timeZone: "UTC" };
    await setNoteCompletion(req, res);
    assert.equal(res.code, 400);
    assert.equal(calls, 2);
    Note.findOneAndUpdate = async () => null;
    req.body = { completed: true, timeZone: "UTC" };
    await setNoteCompletion(req, res);
    assert.equal(res.code, 404);
  } finally {
    Note.findOneAndUpdate = original;
  }
});
