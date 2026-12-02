import { isNewAccount } from "./new-account";

describe("isNewAccount", () => {
  const created = "2026-12-02T10:00:00.000Z";
  it("is true when both timestamps are the same moment", () => {
    expect(isNewAccount({ created_at: created, last_sign_in_at: "2026-12-02T10:00:00.400Z" })).toBe(
      true,
    );
  });
  it("is false at and beyond the window", () => {
    expect(isNewAccount({ created_at: created, last_sign_in_at: "2026-12-02T10:00:15.000Z" })).toBe(
      false,
    );
    expect(isNewAccount({ created_at: created, last_sign_in_at: "2026-12-03T10:00:00Z" })).toBe(
      false,
    );
  });
  it("is false for missing or invalid timestamps", () => {
    expect(isNewAccount(null)).toBe(false);
    expect(isNewAccount({ created_at: created })).toBe(false);
    expect(isNewAccount({ created_at: "nope", last_sign_in_at: "nope" })).toBe(false);
  });
});
