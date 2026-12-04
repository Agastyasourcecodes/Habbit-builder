import { useState } from "react";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import api from "../lib/axios";

export default function DeleteRoadmapButton({ roadmap, onDeleted, disabled = false, onBusyChange }) {
  const [deleting, setDeleting] = useState(false);
  const remove = async () => {
    if (!window.confirm(`Delete "${roadmap.title}"? This removes its checklist progress and calendar activity permanently. Any normal habit created from it will be kept.`)) return;
    setDeleting(true); onBusyChange?.(true);
    try {
      await api.delete(`/roadmaps/${roadmap._id}`);
      toast.success("Roadmap deleted");
      onDeleted(roadmap._id);
    } catch {
      toast.error("Could not delete the roadmap. Please try again.");
    } finally { setDeleting(false); onBusyChange?.(false); }
  };
  return <button type="button" className="btn btn-ghost btn-sm text-error" aria-label={`Delete roadmap: ${roadmap.title}`} disabled={disabled || deleting} onClick={remove}><Trash2 size={16} />{deleting ? "Deleting…" : "Delete roadmap"}</button>;
}
