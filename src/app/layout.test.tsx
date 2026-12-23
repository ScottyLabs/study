import { act, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { JSDOM } from "jsdom";
import { expect, test, vi } from "vitest";

vi.mock("geist/font/sans", () => ({ GeistSans: { variable: "geist-test" } }));
vi.mock("./StoreProvider", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./providers", () => ({
  PostHogProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("react-hot-toast", () => ({ Toaster: () => null }));

import RootLayout from "./layout";

test.each(["light", "dark"])(
  "preserves the saved %s theme without a hydration mismatch",
  async (theme) => {
    const element = <RootLayout><p>Study</p></RootLayout>;
    const html = renderToString(element);
    const dom = new JSDOM(`<!doctype html>${html}`, {
      url: "http://localhost/",
      runScripts: "dangerously",
      beforeParse(window) {
        window.localStorage.setItem("theme", theme);
      },
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let root: Root | undefined;
    try {
      expect(dom.window.document.documentElement.classList.contains("dark"))
        .toBe(theme === "dark");
      vi.stubGlobal("window", dom.window);
      vi.stubGlobal("document", dom.window.document);
      await act(async () => {
        root = hydrateRoot(dom.window.document, element);
      });
      expect(consoleError).not.toHaveBeenCalled();
      expect(dom.window.document.documentElement.classList.contains("dark"))
        .toBe(theme === "dark");
    } finally {
      if (root) await act(async () => root?.unmount());
      vi.unstubAllGlobals();
      dom.window.close();
      consoleError.mockRestore();
    }
  },
);
