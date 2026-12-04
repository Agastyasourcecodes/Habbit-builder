import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePlan, validateGeneratedPlan } from "./gemini.js";

const plan = { title: "Learn DSA", summary: "Start with arrays.", steps: [{ title: "Arrays", description: "Practice the basics", tasks: ["Implement linear search", "Solve two practice problems"] }] };

test("generated plans enforce requested day count and reset all completion state", () => {
  const result = validateGeneratedPlan(plan, 1);
  assert.equal(result.steps[0].tasks[0].done, false);
  assert.throws(() => validateGeneratedPlan(plan, 2), /incomplete plan/);
  assert.throws(() => validateGeneratedPlan({ ...plan, steps: [{ ...plan.steps[0], tasks: [] }] }, 1), /invalid checklist/);
});

test("Gemini uses server-only credentials, validates responses, and reports setup and quota failures", async () => {
  const saved = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    await assert.rejects(generatePlan({ days: 1 }), /not configured/);
    process.env.GEMINI_API_KEY = "test-key-not-a-real-secret";
    const mock = async (url, options) => {
      assert.ok(!url.includes(process.env.GEMINI_API_KEY));
      assert.equal(options.headers["x-goog-api-key"], process.env.GEMINI_API_KEY);
      assert.equal(JSON.parse(options.body).generationConfig.responseMimeType, "application/json");
      return { ok: true, json: async () => ({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(plan) }] } }] }) };
    };
    const result = await generatePlan({ goal: "Learn DSA", days: 1 }, mock);
    assert.equal(result.title, "Learn DSA");
    let attempts = 0;
    const recovered = await generatePlan({ goal: "Learn DSA", days: 1 }, async (...args) => {
      attempts++;
      return attempts < 3 ? { ok: false, status: 503 } : mock(...args);
    });
    assert.equal(attempts, 3);
    assert.equal(recovered.title, "Learn DSA");
    attempts = 0;
    await assert.rejects(generatePlan({ days: 1 }, async () => { attempts++; return { ok: false, status: 429 }; }), /quota/);
    assert.equal(attempts, 1);
    await assert.rejects(generatePlan({ days: 1 }, async () => ({ ok: false, status: 402 })), /billing/);
    await assert.rejects(generatePlan({ days: 1 }, async () => ({ ok: false, status: 429 })), /quota/);
    await assert.rejects(generatePlan({ days: 1 }, async () => ({ ok: false, status: 403 })), /configuration/);
    await assert.rejects(generatePlan({ days: 1 }, async () => ({ ok: true, json: async () => ({ candidates: [{ finishReason: "MAX_TOKENS" }] }) })), /could not finish/);
  } finally {
    if (saved === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved;
  }
});
