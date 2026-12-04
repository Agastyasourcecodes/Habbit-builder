import mongoose from "mongoose";

const taskSchema = new mongoose.Schema({
  text: { type: String, required: true },
  done: { type: Boolean, default: false },
});
const stepSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  tasks: { type: [taskSchema], required: true },
  completedDate: { type: String, default: null },
});
const roadmapSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true },
  summary: { type: String, required: true },
  goal: { type: String, required: true },
  level: String,
  minutesPerDay: Number,
  steps: [stepSchema],
}, { timestamps: true, optimisticConcurrency: true });

export default mongoose.model("Roadmap", roadmapSchema);
