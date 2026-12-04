import { test } from "node:test";
import assert from "node:assert/strict";
import { streaks, shiftDay, dateKey } from "./activity.js";

test("local dates and calendar arithmetic cross months and leap days", () => {
  assert.equal(dateKey(new Date(2026, 0, 2, 0, 5)), "2026-01-02");
  assert.equal(shiftDay("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftDay("2026-01-01", -1), "2025-12-31");
});

test("streaks allow today to be unfinished and ignore duplicates and future dates", () => {
  assert.deepEqual(streaks([], "2026-12-05"), { current: 0, longest: 0 });
  assert.deepEqual(streaks(["2026-12-03", "2026-12-04", "2026-12-04", "2026-12-06"], "2026-12-05"), { current: 2, longest: 2 });
  assert.deepEqual(streaks(["2026-12-03", "2026-12-04", "2026-12-05"], "2026-12-05"), { current: 3, longest: 3 });
  assert.deepEqual(streaks(["2026-12-01", "2026-12-02", "2026-12-03"], "2026-12-05"), { current: 0, longest: 3 });
});
