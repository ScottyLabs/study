import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import TopFilterBar from "./FilterBar";

test("course select keeps matching IDs when server HTML hydrates", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const props = {
    courseOptions: [{ value: "15122", label: "15-122" }],
    selectedCourses: [],
    setSelectedCourses: vi.fn(),
    selectedDateRange: [null, null] as [null, null],
    setSelectedDateRange: vi.fn(),
    searchQuery: "",
    setSearchQuery: vi.fn(),
  };
  const container = document.createElement("div");
  container.innerHTML = renderToString(<TopFilterBar {...props} />);
  document.body.appendChild(container);
  const serverInputId = container.querySelector('[role="combobox"]')?.id;
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  let root: ReturnType<typeof hydrateRoot>;

  await act(async () => {
    root = hydrateRoot(container, <TopFilterBar {...props} />);
  });
  expect(container.querySelector('[role="combobox"]')?.id).toBe(serverInputId);
  expect(errors).not.toHaveBeenCalled();
  await act(async () => root.unmount());
  container.remove();
});
