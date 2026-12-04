import { useEffect, useState } from "react";
import { dateKey } from "./activity";

export default function useToday() {
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    const timer = setInterval(() => setToday(dateKey()), 1000);
    return () => clearInterval(timer);
  }, []);
  return today;
}
