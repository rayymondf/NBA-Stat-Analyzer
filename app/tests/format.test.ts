import { describe, expect, it } from "vitest";
import { bucketLabel, num, pct, signed, zoneLabel } from "../src/web/lib/format.ts";

describe("number formatting", () => {
  it("shows missing values as a dash", () => {
    expect(num(null)).toBe("—");
    expect(pct(undefined)).toBe("—");
    expect(signed(null)).toBe("—");
  });

  it("formats fractions as percentages and signs differences", () => {
    expect(pct(0.4567)).toBe("45.7%");
    expect(signed(3.21)).toBe("+3.2");
    expect(signed(-1)).toBe("−1.0");
    expect(signed(0)).toBe("0.0");
  });
});

describe("labels", () => {
  it("turns NBA tracking buckets into plain labels", () => {
    expect(bucketLabel("defender", "0-2 Feet - Very Tight")).toBe("Very tight (0–2 ft)");
    expect(bucketLabel("defender", "6+ Feet - Wide Open")).toBe("Wide open (6+ ft)");
    expect(bucketLabel("shot_clock", "15-7 Average")).toBe("Average (15–7 s)");
    expect(bucketLabel("shot_clock", "24-22")).toBe("24–22 s");
  });

  it("shortens zone names and keeps unknown ones", () => {
    expect(zoneLabel("Restricted Area")).toBe("At the rim");
    expect(zoneLabel("Somewhere new")).toBe("Somewhere new");
  });
});
