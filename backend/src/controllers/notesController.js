import Note from "../models/Note.js";
import mongoose from "mongoose";

export const setNoteCompletion = async (req, res) => {
  const { completed, timeZone } = req.body;
  if (!mongoose.isValidObjectId(req.params.id) || typeof completed !== "boolean" || typeof timeZone !== "string") {
    return res.status(400).json({ message: "A valid habit, completion status and time zone are required" });
  }
  let date;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(new Date());
    const part = (type) => parts.find((item) => item.type === type).value;
    date = `${part("year")}-${part("month")}-${part("day")}`;
  } catch {
    return res.status(400).json({ message: "Invalid time zone" });
  }
  try {
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      completed ? { $addToSet: { completedDates: date } } : { $pull: { completedDates: date } },
      { new: true, runValidators: true }
    );
    if (!note) return res.status(404).json({ message: "Note not found" });
    return res.json(note);
  } catch (error) {
    console.error("Error updating completion:", error.message);
    return res.status(500).json({ message: "Unable to update completion" });
  }
};

export const getAllNotes = async (req, res) => {
  try {
    const notes = await Note.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json(notes);
  } catch (error) {
    console.error("Error in getAllNotes:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getNoteById = async (req, res) => {
  try {
    const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
    if (!note) return res.status(404).json({ message: "Note not found" });
    res.status(200).json(note);
  } catch (error) {
    console.error("Error in getNoteById:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const createAllNotes = async (req, res) => {
  try {
    const { title, content } = req.body;
    const note = await Note.create({ title, content, user: req.user._id });
    res.status(201).json(note);
  } catch (error) {
    console.error("Error in createAllNotes:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const UpdateAllNotes = async (req, res) => {
  try {
    const { title, content } = req.body;
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { title, content },
      { new: true }
    );
    if (!note) return res.status(404).json({ message: "Note not found" });
    res.status(200).json(note);
  } catch (error) {
    console.error("Error in UpdateAllNotes:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const DeleteAllNotes = async (req, res) => {
  try {
    const note = await Note.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!note) return res.status(404).json({ message: "Note not found" });
    res.status(200).json({ message: "Note deleted successfully" });
  } catch (error) {
    console.error("Error in DeleteAllNotes:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};
