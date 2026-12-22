import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { renderWithIntl } from "@/test/intl";

import { UNDO_WINDOW_MS, useUndo } from "./use-undo";

function Harness({ onUndo }: { readonly onUndo: () => void }) {
  const undo = useUndo();
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          undo.offer("Task done.", onUndo);
        }}
      >
        Do
      </button>
      {undo.region}
    </div>
  );
}

describe("useUndo", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("offers Undo, runs it once and removes the offer", async () => {
    const onUndo = vi.fn();
    renderWithIntl(<Harness onUndo={onUndo} />);
    await userEvent.click(screen.getByRole("button", { name: "Do" }));
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("undo-notice")).toBeNull();
  });

  it("withdraws the offer after the window without undoing", () => {
    vi.useFakeTimers();
    const onUndo = vi.fn();
    renderWithIntl(<Harness onUndo={onUndo} />);
    act(() => {
      screen.getByRole("button", { name: "Do" }).click();
    });
    expect(screen.getByTestId("undo-notice")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(UNDO_WINDOW_MS + 10);
    });
    expect(screen.queryByTestId("undo-notice")).toBeNull();
    expect(onUndo).not.toHaveBeenCalled();
  });
});
