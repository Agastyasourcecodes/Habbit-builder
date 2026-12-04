import { useState } from "react";
import toast from "react-hot-toast";
import api from "../lib/axios";
import { streaks } from "../lib/activity";
import useToday from "../lib/useToday";

export default function CompletionCheckbox({ note, onUpdate }) {
  const [saving, setSaving] = useState(false);
  const today = useToday();
  const checked = (note.completedDates || []).includes(today);
  const { current, longest } = streaks(note.completedDates, today);
  const toggle = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/notes/${note._id}/completion`, {
        completed: !checked,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      onUpdate(data);
    } catch {
      toast.error("Couldn't save completion. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="mt-4 border-t border-base-content/10 pt-4">
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" className="checkbox checkbox-success" checked={checked} disabled={saving} onChange={toggle} />
        <span>{saving ? "Saving…" : checked ? "Completed today" : "Mark done today"}</span>
      </label>
      <p className="text-xs text-base-content/60 mt-2">Current streak: {current} days · Best: {longest} days</p>
    </div>
  );
}
