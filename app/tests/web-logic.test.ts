import { describe, expect, it } from "vitest";
import { parseIds } from "../src/web/lib/ids.ts";
import { axisLimit, rangeStart, verdict } from "../src/web/lib/model.ts";

describe("compare ids in the URL", () => {
  it("keeps unique positive whole numbers, at most 3, in order", () => {
    expect(parseIds("5,2,5,x,-1,1.5,9,7")).toEqual([5, 2, 9]);
    expect(parseIds(undefined)).toEqual([]);
    expect(parseIds("")).toEqual([]);
  });
});

describe("player vs model wording", () => {
  it("calls a result clear only when the whole 95% range is on one side of 0", () => {
    expect(verdict([1.8, 9.9])).toBe("above");
    expect(verdict([-6, -0.1])).toBe("below");
    expect(verdict([-0.5, 4.7])).toBe("unclear");
    expect(verdict([0, 3])).toBe("unclear");
  });

  it("reads the test start date from the model's range", () => {
    expect(rangeStart("2026-05-17..2026-12-16")).toBe("2026-05-17");
    expect(rangeStart("garbage")).toBeNull();
  });

  it("uses a symmetric axis rounded up to 5, never narrower than 5", () => {
    expect(axisLimit([1.2, -3])).toBe(5);
    expect(axisLimit([9.9, -21])).toBe(25);
  });
});

describe("plain URL search strings", async () => {
  const { parsePlainSearch, stringifyPlainSearch } = await import("../src/web/lib/search.ts");

  it("writes numbers and lists without JSON quotes and skips empty values", () => {
    expect(stringifyPlainSearch({ ids: "1641705", season: undefined, player: 2544 })).toBe(
      "?ids=1641705&player=2544",
    );
    expect(stringifyPlainSearch({ ids: "1,2,3", seasonType: "Playoffs" })).toBe(
      "?ids=1,2,3&seasonType=Playoffs",
    );
    expect(stringifyPlainSearch({})).toBe("");
  });

  it("reads them back as text", () => {
    expect(parsePlainSearch("?ids=1,2&seasonType=Regular+Season")).toEqual({
      ids: "1,2",
      seasonType: "Regular Season",
    });
  });
});

describe("games page helpers", async () => {
  const { matchTeams } = await import("../src/web/lib/teams.ts");
  const { addDays, dayLabel, record } = await import("../src/web/lib/format.ts");
  const teams = [
    { teamId: 1, abbr: "LAL", city: "Los Angeles", name: "Lakers" },
    { teamId: 2, abbr: "LAC", city: "LA", name: "Clippers" },
    { teamId: 3, abbr: "BOS", city: "Boston", name: "Celtics" },
  ];
  const abbrs = (q: string) => matchTeams(teams, q).map((t) => t.abbr);

  it("finds teams by nickname, city, abbreviation or word starts", () => {
    expect(abbrs("lakers")).toEqual(["LAL"]);
    expect(abbrs("Boston")).toEqual(["BOS"]);
    expect(abbrs("lac")).toEqual(["LAC"]);
    expect(abbrs("los ang")).toEqual(["LAL"]);
    expect(abbrs("l")).toEqual(["LAL", "LAC"]);
    expect(abbrs("  ")).toEqual([]);
    expect(abbrs("knicks")).toEqual([]);
  });

  it("labels days relative to today and shows records", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayLabel("2026-12-17", "2026-12-17")).toBe("Today");
    expect(dayLabel("2026-12-18", "2026-12-17")).toBe("Tomorrow");
    expect(dayLabel("2026-12-16", "2026-12-17")).toBe("Yesterday");
    expect(dayLabel("2026-12-20", "2026-12-17")).toBe("Sun, Dec 20");
    expect(dayLabel("2025-12-20", "2026-12-17")).toBe("Sat, Dec 20, 2025");
    expect(record(12, 13)).toBe("12-13");
    expect(record(null, 3)).toBeNull();
  });
});

describe("game times and time zones", async () => {
  const { tipoffTime, localGameDate } = await import("../src/web/lib/format.ts");
  // 7:00 pm US Eastern on Dec 17 is 00:00 UTC on Dec 18.
  const game = { date: "2026-12-17", tipoffUtc: "2026-12-18T00:00:00Z" };

  it("shows tip-off with the time zone name", () => {
    expect(tipoffTime(game.tipoffUtc, "America/New_York")).toBe("7:00 PM EST");
    expect(tipoffTime(game.tipoffUtc, "America/Los_Angeles")).toBe("4:00 PM PST");
    expect(tipoffTime(null)).toBeNull();
  });

  it("lists a game under the day it happens in the viewer's time zone", () => {
    expect(localGameDate(game, "America/New_York")).toBe("2026-12-17");
    expect(localGameDate(game, "Europe/London")).toBe("2026-12-18");
    expect(localGameDate({ date: "2026-12-17", tipoffUtc: null })).toBe("2026-12-17");
  });
});

describe("games played since the last refresh", async () => {
  const { awaitingResult, daysSince } = await import("../src/web/lib/format.ts");
  const now = Date.parse("2026-12-21T12:00:00Z");

  it("flags upcoming games whose tip-off has passed", () => {
    expect(awaitingResult({ status: "upcoming", tipoffUtc: "2026-12-20T00:00:00Z" }, now)).toBe(
      true,
    );
    expect(awaitingResult({ status: "upcoming", tipoffUtc: "2026-12-22T00:00:00Z" }, now)).toBe(
      false,
    );
    expect(awaitingResult({ status: "final", tipoffUtc: "2026-12-20T00:00:00Z" }, now)).toBe(false);
    expect(awaitingResult({ status: "upcoming", tipoffUtc: null }, now)).toBe(false);
  });

  it("counts whole days since the last refresh", () => {
    expect(daysSince("2026-12-18T00:16:16+00:00", now)).toBe(3);
    expect(daysSince("2026-12-21T08:00:00Z", now)).toBe(0);
    expect(daysSince(null, now)).toBeNull();
  });
});
