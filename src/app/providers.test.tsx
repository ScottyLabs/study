import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import posthog from "posthog-js";
import { usePostHog } from "~/lib/analytics";
import { afterEach, expect, it, vi } from "vitest";

import { PostHogProvider } from "./providers";

afterEach(() => vi.unstubAllGlobals());

function AnalyticsConsumer() {
  const client = usePostHog();
  return <button onClick={() => client?.capture("group_clicked")}>Capture event</button>;
}

const publicConfig = {
  PUBLIC_POSTHOG_KEY: "test-key",
  PUBLIC_POSTHOG_HOST: "https://analytics.example.test",
};

function response(config: unknown, ok = true) {
  return { ok, json: async () => config };
}

it("loads production settings after rendering and enables capture after initialization", async () => {
  const fetchMock = vi.fn().mockResolvedValue(response(publicConfig));
  vi.stubGlobal("fetch", fetchMock);
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  const capture = vi.spyOn(posthog, "capture").mockImplementation(() => undefined);
  render(<PostHogProvider><AnalyticsConsumer /></PostHogProvider>);

  expect(screen.getByRole("button")).toBeVisible();
  fireEvent.click(screen.getByRole("button"));
  expect(capture).not.toHaveBeenCalled();
  await waitFor(() => expect(init).toHaveBeenCalledWith("test-key", {
    api_host: "https://analytics.example.test",
    defaults: "2025-11-30",
  }));
  expect(fetchMock).toHaveBeenCalledWith("/_kennel/env.json", expect.objectContaining({ cache: "no-store" }));
  fireEvent.click(screen.getByRole("button"));
  expect(capture).toHaveBeenCalledOnce();
});

it("uses the ignored local file during development", async () => {
  vi.stubEnv("NODE_ENV", "development");
  const fetchMock = vi.fn().mockResolvedValue(response(publicConfig));
  vi.stubGlobal("fetch", fetchMock);
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  render(<PostHogProvider><AnalyticsConsumer /></PostHogProvider>);
  await waitFor(() => expect(init).toHaveBeenCalledOnce());
  expect(fetchMock).toHaveBeenCalledWith("/_kennel/env.local.json", expect.anything());
});

it("keeps analytics disabled without warning when configuration is empty", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({})));
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const capture = vi.spyOn(posthog, "capture").mockImplementation(() => undefined);
  render(<PostHogProvider><AnalyticsConsumer /></PostHogProvider>);
  await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole("button"));
  expect(init).not.toHaveBeenCalled();
  expect(capture).not.toHaveBeenCalled();
  expect(warn).not.toHaveBeenCalled();
  await waitFor(() => expect(info).toHaveBeenCalledOnce());
});

it.each([
  ["an unavailable endpoint", response({}, false)],
  ["a partial configuration", response({ PUBLIC_POSTHOG_KEY: "test-key" })],
  ["an invalid host", response({ ...publicConfig, PUBLIC_POSTHOG_HOST: "not-a-url" })],
  ["a non-object response", response([])],
  ["invalid JSON", { ok: true, json: async () => { throw new SyntaxError("invalid JSON"); } }],
])("keeps the app usable and warns for %s", async (_, result) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(result));
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  render(<PostHogProvider><span>Study</span></PostHogProvider>);
  await waitFor(() => expect(warn).toHaveBeenCalledOnce());
  expect(screen.getByText("Study")).toBeVisible();
  expect(init).not.toHaveBeenCalled();
});

it("keeps the app usable if the configuration request fails", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network failure")));
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  render(<PostHogProvider><span>Study</span></PostHogProvider>);
  await waitFor(() => expect(warn).toHaveBeenCalledOnce());
  expect(screen.getByText("Study")).toBeVisible();
  expect(init).not.toHaveBeenCalled();
});

it("times out a stalled configuration request without blocking the app", async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal("fetch", vi.fn((_url, options: RequestInit) => new Promise((_, reject) => {
      options.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    })));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
    const { unmount } = render(<PostHogProvider><span>Study</span></PostHogProvider>);
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.getByText("Study")).toBeVisible();
    expect(warn).toHaveBeenCalledOnce();
    expect(init).not.toHaveBeenCalled();
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

it("does not initialize after the provider unmounts", async () => {
  let resolve!: (value: ReturnType<typeof response>) => void;
  vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise((done) => { resolve = done; })));
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  const { unmount } = render(<PostHogProvider><span>Study</span></PostHogProvider>);
  unmount();
  resolve(response(publicConfig));
  await Promise.resolve();
  await Promise.resolve();
  expect(init).not.toHaveBeenCalled();
});
