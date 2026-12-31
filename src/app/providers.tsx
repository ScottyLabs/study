"use client";

import { useEffect } from "react";

import posthog from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react";
import { setAnalyticsReady } from "~/lib/analytics";

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const controller = new AbortController();
    let unmounted = false;
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    setAnalyticsReady(false);

    async function initialize() {
      try {
        const path = process.env.NODE_ENV === "development"
          ? "/_kennel/env.local.json"
          : "/_kennel/env.json";
        const response = await fetch(path, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Public configuration unavailable");
        const config: unknown = await response.json();
        if (!config || typeof config !== "object" || Array.isArray(config)) {
          throw new Error("Invalid public configuration");
        }
        const { PUBLIC_POSTHOG_KEY: key, PUBLIC_POSTHOG_HOST: host } = config as Record<string, unknown>;
        if (key === undefined && host === undefined) {
          console.info("PostHog is disabled: no public configuration was provided.");
          return;
        }
        if (typeof key !== "string" || !key.trim() || typeof host !== "string" || !host.trim()) {
          throw new Error("Incomplete PostHog configuration");
        }
        const url = new URL(host.trim());
        if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid PostHog host");
        if (unmounted) return;
        posthog.init(key.trim(), { api_host: host.trim(), defaults: "2025-11-30" });
        setAnalyticsReady(true);
      } catch {
        if (!unmounted) console.warn("PostHog is disabled: public configuration could not be loaded or validated.");
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void initialize();
    return () => {
      unmounted = true;
      controller.abort();
      window.clearTimeout(timeout);
      setAnalyticsReady(false);
    };
  }, []);

  return <PHProvider client={posthog}>{children}</PHProvider>;
}
