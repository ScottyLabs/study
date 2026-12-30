import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.resetModules(); });

test("active pages recheck the session after an hour without sending a request on every interaction", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ user: { id: "user", name: "Test", email: "test@example.com", image: null, andrewID: "test" } }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  const { useUser } = await import("~/lib/auth-client");
  const hook = renderHook(() => useUser());
  await act(async () => {});
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => { window.dispatchEvent(new Event("pointerdown")); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await act(async () => { window.dispatchEvent(new Event("keydown")); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  vi.setSystemTime(new Date("2026-01-01T13:01:00Z"));
  await act(async () => { window.dispatchEvent(new Event("pointerdown")); });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  vi.setSystemTime(new Date("2026-01-01T13:01:05Z"));
  await act(async () => { window.dispatchEvent(new Event("focus")); });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  hook.unmount();
});
