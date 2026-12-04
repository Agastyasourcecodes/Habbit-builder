import User from "../models/User.js";
import { PlanError } from "./gemini.js";

export const FREE_GENERATIONS = 3;
export const quotaSummary = (user) => ({
  freeLimit: FREE_GENERATIONS,
  freeUsed: user.aiFreeUsed || 0,
  freeRemaining: Math.max(0, FREE_GENERATIONS - (user.aiFreeUsed || 0)),
  credits: user.aiCredits || 0,
  unlimited: Boolean(user.aiUnlimited),
});

export async function withAiQuota(userId, work, users = User) {
  // The database condition makes the final free slot safe across tabs and servers.
  if (await users.exists({ _id: userId, aiUnlimited: true })) return work();
  let field = "aiFreeUsed";
  let reserved = await users.findOneAndUpdate({
    _id: userId, $expr: { $lt: [{ $ifNull: ["$aiFreeUsed", 0] }, FREE_GENERATIONS] },
  }, { $inc: { aiFreeUsed: 1 } }, { new: true });
  if (!reserved) {
    field = "aiCredits";
    reserved = await users.findOneAndUpdate({ _id: userId, aiCredits: { $gt: 0 } }, { $inc: { aiCredits: -1 } }, { new: true });
  }
  if (!reserved) throw new PlanError("You've used your 3 free AI generations. Get 10 more for ₹199 or unlimited access for ₹499.", 402);
  try { return await work(); } catch (error) {
    // Refund the reserved slot when generation or saving the plan fails.
    const refundFilter = field === "aiCredits" ? { _id: userId } : {
      _id: userId, aiFreeUsed: { $gt: 0 },
      $expr: { $eq: [{ $ifNull: ["$aiFreeVersion", 0] }, reserved.aiFreeVersion || 0] },
    };
    await users.updateOne(refundFilter, { $inc: { [field]: field === "aiCredits" ? 1 : -1 } });
    throw error;
  }
}
