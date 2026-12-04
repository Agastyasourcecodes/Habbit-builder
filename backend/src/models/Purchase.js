import mongoose from "mongoose";

const purchaseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  plan: { type: String, enum: ["credits10", "unlimited"], required: true },
  orderId: { type: String, unique: true, required: true },
  paymentId: { type: String, unique: true, sparse: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: "INR" },
  status: { type: String, enum: ["created", "paid"], default: "created" },
}, { timestamps: true });

export default mongoose.model("Purchase", purchaseSchema);
