"use client";

import { useSyncExternalStore } from "react";
import { usePostHog as usePostHogClient } from "posthog-js/react";

let ready = false;
const listeners = new Set<() => void>();
export function setAnalyticsReady(value: boolean) {
  ready = value;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePostHog() {
  const client = usePostHogClient();
  return useSyncExternalStore(subscribe, () => ready, () => false) ? client : null;
}
