import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { vi } from "vitest";

import { renderWithQuery } from "@/test/intl";

import { TaskWidgetUndo, useTaskUndo } from "./task-widget-undo";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

function List() {
  const offer = useTaskUndo();
  const [gone, setGone] = useState(false);
  if (gone) return <p>Nothing to do</p>;
  return (
    <button
      type="button"
      onClick={() => {
        offer?.({ id: "t1", title: "Stamps" });
        setGone(true);
      }}
    >
      Tick
    </button>
  );
}

describe("TaskWidgetUndo", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the Undo after the list is replaced by the empty state, and reopens the task", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ outcome: "reopened", completedAt: null, completedBy: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderWithQuery(
      <TaskWidgetUndo>
        <List />
      </TaskWidgetUndo>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Tick" }));
    expect(screen.getByText("Nothing to do")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, { method: string; body: string }];
    expect(url).toBe("/api/v1/tasks/t1/completion");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body)).toEqual({ completed: false });
  });
});
