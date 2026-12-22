import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { axeViolations } from "@/test/axe";
import { renderWithQuery } from "@/test/intl";

import { Top3List } from "./top3-list";

const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const A = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0101";
const B = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0102";
const C = "6f2c1f0e-1d7a-4b8e-9c55-2b2f6b0a0103";

const fetchMock = vi.fn<typeof fetch>();
let answer = { status: 200, body: {} as unknown };
beforeEach(() => {
  answer = { status: 200, body: {} };
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json(answer.body, { status: answer.status })),
  );
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  router.refresh.mockClear();
});

const item = (id: string, title: string, completed = false) => ({
  id,
  title,
  completed,
  canComplete: true,
});

describe("Top3List", () => {
  it("counts finished tasks out of three and has no accessibility violations", async () => {
    const { container } = renderWithQuery(
      <Top3List
        homeId={null}
        items={[item(A, "Pay rent", true), item(B, "Call the dentist")]}
        candidates={[{ id: C, title: "Water plants" }]}
      />,
    );
    expect(screen.getByTestId("top3-counter")).toHaveTextContent("1/3");
    expect(screen.getAllByTestId("top3-item")).toHaveLength(2);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("pins the chosen task through the API and refreshes", async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <Top3List homeId={null} items={[]} candidates={[{ id: C, title: "Water plants" }]} />,
    );
    expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
    await user.selectOptions(screen.getByRole("combobox"), C);
    await user.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/tasks/${C}/focus`,
        expect.objectContaining({ method: "PUT", body: JSON.stringify({ pinned: true }) }),
      );
    });
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
  });

  it("unpins and completes through the API", async () => {
    const user = userEvent.setup();
    renderWithQuery(<Top3List homeId={null} items={[item(A, "Pay rent")]} candidates={[]} />);
    await user.click(screen.getByRole("checkbox", { name: "Complete Pay rent" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/tasks/${A}/completion`,
        expect.objectContaining({ method: "PUT", body: JSON.stringify({ completed: true }) }),
      );
    });
    await user.click(screen.getByRole("button", { name: "Remove Pay rent from your Top 3" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/v1/tasks/${A}/focus`,
        expect.objectContaining({ body: JSON.stringify({ pinned: false }) }),
      );
    });
  });

  it("offers no picker when three are pinned", () => {
    renderWithQuery(
      <Top3List
        homeId={null}
        items={[item(A, "One"), item(B, "Two"), item(C, "Three")]}
        candidates={[{ id: "x", title: "Four" }]}
      />,
    );
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("says when the limit was reached", async () => {
    answer = { status: 409, body: { error: "limit-reached" } };
    const user = userEvent.setup();
    renderWithQuery(
      <Top3List homeId={null} items={[]} candidates={[{ id: C, title: "Water plants" }]} />,
    );
    await user.selectOptions(screen.getByRole("combobox"), C);
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already have three");
  });
});
