import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { renderWithQuery } from "@/test/intl";

import { QuickAddTask } from "./quick-add-task";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

const LIST = "0b8f6f0e-0000-4000-8000-000000000001";

describe("QuickAddTask", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the title to the widget's list and clears the field", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ revision: 1 }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderWithQuery(<QuickAddTask homeId={null} listId={LIST} />);
    const field = await screen.findByRole("textbox", { name: "Add a task" });
    await userEvent.type(field, "Buy stamps{Enter}");
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const [, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    const body = JSON.parse(init.body) as Record<string, unknown>;
    expect(body).toMatchObject({ title: "Buy stamps", listId: LIST, homeId: null, dueDate: null });
    await waitFor(() => {
      expect(field).toHaveValue("");
    });
  });

  it("does not send an empty title", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderWithQuery(<QuickAddTask homeId={null} listId={LIST} />);
    const field = await screen.findByRole("textbox", { name: "Add a task" });
    await userEvent.type(field, "   {Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(field).toHaveAttribute("aria-invalid", "true");
  });
});
