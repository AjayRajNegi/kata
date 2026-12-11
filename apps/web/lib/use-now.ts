import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;
let now = Date.now();

function subscribe(onChange: () => void): () => void {
  now = Date.now();
  const id = window.setInterval(() => {
    now = Date.now();
    onChange();
  }, TICK_MS);
  return () => window.clearInterval(id);
}

const getSnapshot = () => now;

/** Current time in ms, refreshed every 30 s so "started" states update on an open page. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
