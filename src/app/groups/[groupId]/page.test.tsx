import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const { requireContentAccess } = vi.hoisted(() => ({
  requireContentAccess: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("~/lib/require-content-access", () => ({ requireContentAccess }));
vi.mock("~/components/layout/AuthenticatedShell", () => ({
  AuthenticatedShell: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("~/features/groups/components/SharedGroupPage", () => ({
  SharedGroupPage: ({ groupId }: { groupId: string }) => <div>{groupId}</div>,
}));

import GroupPage from "./page";

describe("group page", () => {
  test("awaits route params before checking access and rendering the group", async () => {
    const result = await GroupPage({
      params: Promise.resolve({ groupId: "group-123" }),
    });

    expect(requireContentAccess).toHaveBeenCalledWith("/groups/group-123");
    render(result);
    expect(screen.getByText("group-123")).toBeVisible();
  });
});
