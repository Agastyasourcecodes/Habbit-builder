import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
{
   title:{
    type:String,
    required:true,
   },
   content:{
    type:String,
    required:true,
   },
  user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    completedDates: { type: [String], default: [] },
    sourceRoadmap: { type: mongoose.Schema.Types.ObjectId, ref: "Roadmap", unique: true, sparse: true },


},
    { timestamps: true }
);
const Note=mongoose.model("Note",noteSchema);
export default Note;
