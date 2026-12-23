import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { GroupModalFields } from "./GroupModalFields";

test("the date picker opens with the React 19-compatible version", async () => {
  vi.stubGlobal("ResizeObserver", class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  });
  const user = userEvent.setup();
  const setDate = vi.fn();
  render(
    <GroupModalFields
      title=""
      setTitle={vi.fn()}
      titleMaxLength={200}
      course=""
      setCourse={vi.fn()}
      classes={[]}
      purpose=""
      setPurpose={vi.fn()}
      date={new Date(2030, 0, 15, 12)}
      setDate={setDate}
      location=""
      setLocation={vi.fn()}
      locationMaxLength={200}
      seats=""
      setSeats={vi.fn()}
      details=""
      setDetails={vi.fn()}
    />,
  );

  await user.click(screen.getByPlaceholderText("Date/Time"));
  expect(await screen.findByRole("dialog")).toBeVisible();
  await user.click(screen.getByLabelText("Choose Wednesday, January 16th, 2030"));
  expect(setDate).toHaveBeenCalledWith(expect.any(Date));
});
