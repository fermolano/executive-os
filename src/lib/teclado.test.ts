import { describe, expect, it } from "vitest";
import { escribiendo } from "./teclado";

describe("escribiendo", () => {
  it("es true en input, textarea, select y contenteditable", () => {
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) expect(escribiendo({ tagName })).toBe(true);
    expect(escribiendo({ tagName: "DIV", isContentEditable: true })).toBe(true);
  });
  it("es false en botones, divs y null", () => {
    expect(escribiendo({ tagName: "BUTTON" })).toBe(false);
    expect(escribiendo({ tagName: "DIV", isContentEditable: false })).toBe(false);
    expect(escribiendo(null)).toBe(false);
  });
});
