import { useCallback, useEffect, useState } from "react";
import api from "./axios";

export default function useAiUsage() {
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    api.get("/billing/usage").then(({ data }) => { if (active) { setUsage(data); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [revision]);
  return { usage, error, refresh, exhausted: Boolean(usage && !usage.unlimited && usage.freeRemaining + usage.credits === 0) };
}
