import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import en from "@/i18n/messages/en.json";

import { RingActionButton } from "./ring-action";

const mocks = vi.hoisted(() => ({
  goalAdd: vi.fn(),
  undo: vi.fn(),
  habitAdd: vi.fn(),
  check: vi.fn(),
  toast: vi.fn(),
  goalError: null as { failure: string } | null,
  habitFailure: null as string | null,
}));

vi.mock("@/components/ui/toast", () => ({ useToast: () => ({ show: mocks.toast }) }));

vi.mock("@/components/goals/goal-progress", () => ({
  useAddProgress: () => ({
    busy: false,
    error: mocks.goalError,
    reset: vi.fn(),
    mutate: mocks.goalAdd,
  }),
}));
vi.mock("@/components/goals/use-goal-mutation", () => ({
  useGoalMutation: () => ({ busy: false, error: null, reset: vi.fn(), mutate: mocks.undo }),
}));
vi.mock("@/components/goals/use-goal-texts", () => ({
  useGoalTexts: () => ({
    failure: (code: string) => `failed:${code}`,
    amount: (n: number, unit: string | null) => `${String(n)} ${unit ?? ""}`.trim(),
  }),
}));
vi.mock("@/components/habits/use-habit-contributions", () => ({
  useHabitContributions: () => ({
    failureText: mocks.habitFailure,
    reset: vi.fn(),
    add: { busy: false, mutate: mocks.habitAdd },
  }),
}));
vi.mock("@/components/habits/use-habit-checkins", () => ({
  useHabitCheckins: () => ({
    failureText: mocks.habitFailure,
    reset: vi.fn(),
    complete: { busy: false, mutate: mocks.check },
  }),
}));
vi.mock("@/components/habits/use-numeric-texts", () => ({
  useNumericTexts: () => ({ amount: (n: number, unit: string) => `${String(n)} ${unit}` }),
}));

function show(action: Parameters<typeof RingActionButton>[0]["action"]) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <RingActionButton action={action} />
    </NextIntlClientProvider>,
  );
}

describe("RingActionButton", () => {
  it("adds one to a goal and names what it adds", async () => {
    show({ kind: "goal-add", goalId: "g1", name: "Run", unit: "days", unitKind: "custom" });
    const button = await screen.findByRole("button", { name: "Add 1 days to Run" });
    expect(button).toHaveTextContent("1 days");
    await userEvent.setup().click(button);
    expect(mocks.goalAdd).toHaveBeenCalledWith(expect.objectContaining({ quantity: "1" }));
  });

  it("takes today's check back when tapped again", async () => {
    show({ kind: "goal-checked", goalId: "g1", name: "Run", entryId: "e1" });
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Checked today: Run. Tap to undo" }));
    expect(mocks.undo).toHaveBeenCalledTimes(1);
    expect(mocks.goalAdd).not.toHaveBeenCalled();
  });

  it("adds the habit's step and shows the amount", async () => {
    show({
      kind: "habit-add",
      habitId: "h1",
      name: "Water",
      revision: 2,
      amount: 250,
      unit: "ml",
      unitKind: "preset",
    });
    const button = await screen.findByRole("button", { name: "Add 250 ml to Water" });
    expect(button).toHaveTextContent("250 ml");
    await userEvent.setup().click(button);
    expect(mocks.habitAdd).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: "250", source: "widget", revision: 2 }),
    );
  });

  it("completes a habit for today", async () => {
    show({ kind: "habit-check", habitId: "h1", name: "Read", today: "2026-01-01" });
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Complete Read today" }));
    expect(mocks.check).toHaveBeenCalledWith(
      expect.objectContaining({ habitId: "h1", onDate: "2026-01-01", source: "widget" }),
    );
  });

  it("says out loud when a change fails", async () => {
    mocks.goalError = { failure: "forbidden" };
    show({ kind: "goal-add", goalId: "g1", name: "Run", unit: "days", unitKind: "custom" });
    await screen.findByRole("button", { name: "Add 1 days to Run" });
    expect(mocks.toast).toHaveBeenCalledWith({ title: "failed:forbidden", tone: "error" });
    mocks.goalError = null;
  });
});
