import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: { type: String, default: "admin-owner" },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });
export default mongoose.model("AdminSettings", schema);
