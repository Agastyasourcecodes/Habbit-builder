export const dateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const shiftDay = (key, offset) => {
  const date = new Date(`${key}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return dateKey(date);
};

export const streaks = (dates = [], today = dateKey()) => {
  const sorted = [...new Set(dates)].filter((day) => day <= today).sort();
  const days = new Set(sorted);
  let current = 0;
  let cursor = days.has(today) ? today : shiftDay(today, -1);
  while (days.has(cursor)) {
    current++;
    cursor = shiftDay(cursor, -1);
  }
  let longest = 0;
  let run = 0;
  sorted.forEach((day, index) => {
    run = index && shiftDay(sorted[index - 1], 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return { current, longest };
};
