import { test } from "node:test";
import assert from "node:assert/strict";
import { withAiQuota, quotaSummary } from "./aiQuota.js";

function account(initial = {}) {
  const state = { aiFreeUsed: 0, aiFreeVersion: 0, aiCredits: 0, aiUnlimited: false, ...initial };
  return { state,
    async exists() { return state.aiUnlimited; },
    async findOneAndUpdate(filter, update) {
      if (filter.$expr ? state.aiFreeUsed >= 3 : state.aiCredits <= 0) return null;
      for (const [key, value] of Object.entries(update.$inc)) state[key] += value;
      return { ...state };
    },
    async updateOne(filter, update) {
      if (filter.aiFreeUsed && state.aiFreeUsed <= 0) return;
      if (filter.$expr && filter.$expr.$eq[1] !== state.aiFreeVersion) return;
      for (const [key, value] of Object.entries(update.$inc)) state[key] += value;
    },
  };
}
test("only three parallel requests can reserve a free generation", async () => {
  const user = account();
  const result = await Promise.allSettled(Array.from({ length: 10 }, () => withAiQuota("owner", async () => "plan", user)));
  assert.equal(result.filter((item) => item.status === "fulfilled").length, 3);
  assert.equal(result.filter((item) => item.status === "rejected" && item.reason.status === 402).length, 7);
  assert.equal(user.state.aiFreeUsed, 3);
});
test("failed generation refunds free or paid allowance and credits are consumed after free slots", async () => {
  const user = account({ aiFreeUsed: 2, aiCredits: 10 });
  await assert.rejects(withAiQuota("owner", async () => { throw new Error("Gemini unavailable"); }, user));
  assert.equal(user.state.aiFreeUsed, 2);
  await withAiQuota("owner", async () => "plan", user);
  assert.equal(user.state.aiFreeUsed, 3);
  assert.equal(user.state.aiCredits, 10);
  await withAiQuota("owner", async () => "extension", user);
  assert.equal(user.state.aiCredits, 9);
  await assert.rejects(withAiQuota("owner", async () => { throw new Error("Save failed"); }, user));
  assert.equal(user.state.aiCredits, 9);
});
test("unlimited accounts bypass lifetime quotas and old accounts receive three free slots", async () => {
  const user = account({ aiUnlimited: true, aiFreeUsed: 3 });
  await Promise.all(Array.from({ length: 20 }, () => withAiQuota("owner", async () => "plan", user)));
  assert.equal(user.state.aiFreeUsed, 3);
  assert.deepEqual(quotaSummary({}), { freeLimit: 3, freeUsed: 0, freeRemaining: 3, credits: 0, unlimited: false });
});

test("a failed request from before an admin reset cannot refund a newer reservation", async () => {
  const user = account({ aiFreeUsed: 2 });
  await assert.rejects(withAiQuota("owner", async () => {
    user.state.aiFreeVersion = 1;
    user.state.aiFreeUsed = 1;
    throw new Error("Old generation failed after reset");
  }, user));
  assert.equal(user.state.aiFreeUsed, 1);
});
