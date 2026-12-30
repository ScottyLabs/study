import { fireEvent, render, screen } from "@testing-library/react";
import posthog from "posthog-js";
import { usePostHog } from "~/lib/analytics";
import { expect, it, vi } from "vitest";

import { PostHogProvider } from "./providers";

function AnalyticsConsumer() {
  const client = usePostHog();
  return (
    <button onClick={() => client?.capture("group_clicked", { group: "test" })}>
      Capture event
    </button>
  );
}

it("initializes the configured client and provides it to event consumers", () => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://analytics.example.test");
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);
  const capture = vi
    .spyOn(posthog, "capture")
    .mockImplementation(() => undefined);

  render(
    <PostHogProvider>
      <AnalyticsConsumer />
    </PostHogProvider>,
  );

  expect(init).toHaveBeenCalledWith("test-key", {
    api_host: "https://analytics.example.test",
    defaults: "2025-11-30",
  });
  fireEvent.click(screen.getByRole("button", { name: "Capture event" }));
  expect(capture).toHaveBeenCalledWith("group_clicked", { group: "test" });
});

it("renders children without initializing analytics when no key is configured", () => {
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
  const init = vi.spyOn(posthog, "init").mockImplementation(() => posthog);

  render(
    <PostHogProvider>
      <><span>Study</span><AnalyticsConsumer /></>
    </PostHogProvider>,
  );

  expect(screen.getByText("Study")).toBeVisible();
  expect(init).not.toHaveBeenCalled();
  const capture = vi.spyOn(posthog, "capture");
  fireEvent.click(screen.getByRole("button", { name: "Capture event" }));
  expect(capture).not.toHaveBeenCalled();
});
