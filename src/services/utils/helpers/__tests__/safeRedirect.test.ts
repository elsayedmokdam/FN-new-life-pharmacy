import { describe, expect, it } from "vitest";
import { safeRedirect } from "../safeRedirect";

describe("safeRedirect", () => {
  it("allows clean same-site relative paths with query and hash", () => {
    expect(safeRedirect("/owner/dashboard")).toBe("/owner/dashboard");
    expect(safeRedirect("/owner/pos?branchId=123#cart")).toBe(
      "/owner/pos?branchId=123#cart",
    );
  });

  it("rejects protocol-relative and external URLs", () => {
    expect(safeRedirect("//evil.com/phish", "/owner")).toBe("/owner");
    expect(safeRedirect("https://evil.com/phish", "/owner")).toBe("/owner");
    expect(safeRedirect("javascript:alert(1)", "/owner")).toBe("/owner");
  });

  it("rejects backslash and control-character redirect bypasses", () => {
    expect(safeRedirect("/\\evil.com", "/owner")).toBe("/owner");
    expect(safeRedirect("/owner\\@evil.com", "/owner")).toBe("/owner");
    expect(safeRedirect("/owner\r\nSet-Cookie:a=b", "/owner")).toBe("/owner");
    expect(safeRedirect("/owner\t/evil", "/owner")).toBe("/owner");
  });

  it("falls back for null, undefined, or empty strings", () => {
    expect(safeRedirect(null, "/signin")).toBe("/signin");
    expect(safeRedirect(undefined, "/signin")).toBe("/signin");
    expect(safeRedirect("   ", "/signin")).toBe("/signin");
  });
});
