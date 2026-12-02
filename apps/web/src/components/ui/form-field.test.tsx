import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { axeViolations } from "@/test/axe";

import { FormField } from "./form-field";

describe("FormField", () => {
  it("links label, help, counter and the exact error to the control", async () => {
    const { container } = render(
      <FormField
        label="Due date"
        description="Pick a day"
        counter="3 / 5"
        error="Choose a later date"
        required
      >
        {(control) => <input {...control} type="date" />}
      </FormField>,
    );
    const input = screen.getByLabelText(/Due date/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Pick a day 3 / 5 Choose a later date");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("is not invalid without an error and reserves room when asked", () => {
    const { container } = render(
      <FormField label="Name" reserveError>
        {(control) => <input {...control} />}
      </FormField>,
    );
    expect(screen.getByLabelText("Name")).not.toHaveAttribute("aria-invalid");
    expect(container.querySelector(".min-h-5")).not.toBeNull();
  });
});
