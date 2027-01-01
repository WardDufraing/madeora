import type { Mock } from "vitest";

import { PUT as reschedule } from "./[taskId]/due-date/route";

interface State {
  identity: { userId: string } | null;
  rpc: Mock<(name: string, args: Record<string, unknown>) => { data: unknown; error: unknown }>;
  task: { status: string; value?: Record<string, unknown> };
}
const state = vi.hoisted((): State => ({
  identity: { userId: "user-a" },
  rpc: vi.fn(),
  task: { status: "not-found" },
}));

const TASK = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0020";

vi.mock("@/auth/identity", () => ({
  getVerifiedIdentity: () => Promise.resolve(state.identity),
}));
vi.mock("@/auth/supabase-server", () => ({
  createSupabaseServerClient: () =>
    Promise.resolve({
      rpc: (name: string, args: Record<string, unknown>) => Promise.resolve(state.rpc(name, args)),
    }),
}));
vi.mock("@/tasks/data", () => ({ getTask: () => Promise.resolve(state.task) }));
vi.mock("@madeora/config/env/public", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_APP_URL: "https://madeora.example" }),
}));

function put(
  body: unknown,
  headers: Record<string, string> = { origin: "https://madeora.example", host: "madeora.example" },
) {
  return reschedule(
    new Request(`https://madeora.example/api/v1/tasks/${TASK}/due-date`, {
      method: "PUT",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ taskId: TASK }) },
  );
}

const plain = {
  title: "Pay bill",
  description: "Electricity",
  startDate: "2026-12-21",
  dueDate: "2026-12-22",
  priority: "high",
  labels: [{ id: "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0099" }],
  series: null,
};

beforeEach(() => {
  state.identity = { userId: "user-a" };
  state.rpc.mockReset();
  state.rpc.mockReturnValue({ data: [{ outcome: "saved", revision: 5 }], error: null });
  state.task = { status: "ok", value: plain };
});

describe("PUT /api/v1/tasks/:id/due-date", () => {
  it("changes only the due date and keeps the rest of the task", async () => {
    const response = await put({ expectedRevision: 4, dueDate: "2026-12-26" });
    expect(response.status).toBe(200);
    const [name, args] = state.rpc.mock.calls[0] ?? [];
    expect(name).toBe("update_task");
    expect(args).toMatchObject({
      p_task_id: TASK,
      p_expected_revision: 4,
      p_title: "Pay bill",
      p_description: "Electricity",
      p_due_date: "2026-12-26",
      p_priority: "high",
    });
    expect(args?.p_start_date).toBe("2026-12-21");
  });

  it("moves a start date that would end up after the new due date, keeping its lead", async () => {
    await put({ expectedRevision: 4, dueDate: "2026-12-20" });
    expect(state.rpc.mock.calls[0]?.[1]?.p_start_date).toBe("2026-12-19");
  });

  it("answers 404 for a task the person cannot see", async () => {
    state.task = { status: "not-found" };
    expect((await put({ expectedRevision: 4, dueDate: "2026-12-26" })).status).toBe(404);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("refuses a repeating task", async () => {
    state.task = { status: "ok", value: { ...plain, series: { revision: 1 } } };
    expect((await put({ expectedRevision: 4, dueDate: "2026-12-26" })).status).toBe(409);
    expect(state.rpc).not.toHaveBeenCalled();
  });

  it("rejects a bad body, a foreign origin and a signed-out caller", async () => {
    expect((await put({ expectedRevision: 4, dueDate: "tomorrow" })).status).toBe(400);
    expect(
      (
        await put(
          { expectedRevision: 4, dueDate: "2026-12-26" },
          { origin: "https://evil.example", host: "madeora.example" },
        )
      ).status,
    ).toBeGreaterThanOrEqual(400);
    state.identity = null;
    expect((await put({ expectedRevision: 4, dueDate: "2026-12-26" })).status).toBe(401);
    expect(state.rpc).not.toHaveBeenCalled();
  });
});
