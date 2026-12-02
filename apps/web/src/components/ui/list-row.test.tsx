import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { axeViolations } from "@/test/axe";

import { ListRow } from "./list-row";

describe("ListRow", () => {
  it("shows leading control, title, meta line, trailing info, hover actions and menu", async () => {
    const { container } = render(
      <ul>
        <ListRow
          leading={<input type="checkbox" aria-label="Done" />}
          title="Buy milk"
          meta="Today · Anna"
          trailing="10:00"
          hoverActions={<button type="button">Delete</button>}
          menu={<button type="button">More</button>}
        />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("Buy milk");
    expect(screen.getByText("Today · Anna")).toBeInTheDocument();
    expect(screen.getByText("10:00")).toBeInTheDocument();
    // Hover actions stay in the DOM and the accessibility tree, so keyboard focus reveals them.
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "More" })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("renders only a title", () => {
    render(
      <ul>
        <ListRow title="Only" />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("Only");
  });
});
