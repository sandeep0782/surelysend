"use client";

import { useCallback, useSyncExternalStore } from "react";

const subscribers = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(listener: () => void) {
  subscribers.add(listener);
  if (timer === undefined) {
    timer = setInterval(() => subscribers.forEach(callback => callback()), 1000);
  }
  return () => {
    subscribers.delete(listener);
    if (!subscribers.size && timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
const snapshot = () => Math.floor(Date.now() / 1000) * 1000;
const serverSnapshot = () => null;

export function useClientClock(): number | null {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}


// A boolean snapshot only changes when the recorded date is reached (or the
// clock moves backwards across it). Existing clock users retain second ticks.
const serverDeadlineSnapshot = () => false;
const unsubscribeNothing = () => {};

export function useClientDeadlineReached(timestamp: number | null): boolean {
  const subscribeDeadline = useCallback((listener: () => void) => {
    if (timestamp === null) return unsubscribeNothing;
    return subscribe(listener);
  }, [timestamp]);

  const deadlineSnapshot = useCallback(
    () => timestamp !== null && timestamp <= Date.now(),
    [timestamp],
  );

  return useSyncExternalStore(
    subscribeDeadline, deadlineSnapshot, serverDeadlineSnapshot,
  );
}
