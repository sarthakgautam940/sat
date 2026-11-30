import { describe, expect, it } from "vitest";
import { checkGridIn, cleanGridInput, parseNumber } from "./answer";

describe("grid-in answers", () => {
  it("parses integers, decimals, fractions, and negatives", () => {
    expect(parseNumber("403")).toBe(403);
    expect(parseNumber(".0465")).toBeCloseTo(0.0465);
    expect(parseNumber("-49/10")).toBeCloseTo(-4.9);
    expect(parseNumber("−3")).toBe(-3);
    expect(parseNumber("abc")).toBeNull();
    expect(parseNumber("1/0")).toBeNull();
  });
  it("accepts any listed form and equivalent fractions", () => {
    const acc = ["-4.9", "-49/10"];
    expect(checkGridIn("-4.9", acc)).toBe(true);
    expect(checkGridIn("-49/10", acc)).toBe(true);
    expect(checkGridIn("-98/20", acc)).toBe(true);
    expect(checkGridIn("4.9", acc)).toBe(false);
  });
  it("accepts a leading zero but not a shorter rounding", () => {
    const acc = [".0465", "2/43"];
    expect(checkGridIn("0.0465", acc)).toBe(true);
    expect(checkGridIn("2/43", acc)).toBe(true);
    expect(checkGridIn(".05", acc)).toBe(false);
  });
  it("follows the test's rule for decimals too long to fit: round or truncate, but fill the box", () => {
    const acc = [".2857", "2/7"];
    for (const ok of [".2857", "0.2857", "0.285", "0.286", "2/7", "4/14"]) expect(checkGridIn(ok, acc), ok).toBe(true);
    for (const bad of [".286", ".29", "0.29", "0.28", ".2858", "0.287"]) expect(checkGridIn(bad, acc), bad).toBe(false);
    // the College Board's own example, 2/3
    const twoThirds = ["2/3"];
    for (const ok of [".6666", ".6667", "0.666", "0.667"]) expect(checkGridIn(ok, twoThirds), ok).toBe(true);
    for (const bad of [".66", ".67", "0.66", "0.67"]) expect(checkGridIn(bad, twoThirds), bad).toBe(false);
  });
  it("applies the rule to negatives (6 characters with the minus sign)", () => {
    const acc = ["-2/7"];
    for (const ok of ["-.2857", "-0.285", "-0.286"]) expect(checkGridIn(ok, acc), ok).toBe(true);
    for (const bad of ["-.286", "-0.29", "0.285"]) expect(checkGridIn(bad, acc), bad).toBe(false);
  });
  it("rounds against the exact answer, not the key's own rounding", () => {
    // 41/81 = 0.506172...; the key lists .5061 and .5062 as well
    const acc = [".5061", ".5062", "41/81"];
    expect(checkGridIn("0.506", acc)).toBe(true);
    expect(checkGridIn("0.50617", acc)).toBe(true); // a longer decimal typed before the box had its limit
    expect(checkGridIn("0.50619", acc)).toBe(false);
  });
  it("accepts a longer correct decimal kept from before the box had its limit", () => {
    expect(checkGridIn("0.28571", [".2857", "2/7"])).toBe(true);
    expect(checkGridIn("43.904", ["44"])).toBe(false);
  });
  it("keeps what the box holds: 5 characters, 6 with a minus sign", () => {
    expect(cleanGridInput("0.285714285714")).toBe("0.285");
    expect(cleanGridInput("-0.285714")).toBe("-0.285");
    expect(cleanGridInput("2/7 ")).toBe("2/7");
    expect(cleanGridInput("-49/10")).toBe("-49/10");
  });
});
