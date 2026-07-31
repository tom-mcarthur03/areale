import { describe, expect, it } from "vitest";
import { searchCountries } from "@/lib/search";

describe("country autocomplete", () => {
  it.each([
    ["Czech Republic", "CZE"],
    ["Ivory Coast", "CIV"],
    ["DRC", "COD"],
    ["Congo", "COG"],
    ["East Timor", "TLS"],
    ["Swaziland", "SWZ"],
    ["Burma", "MMR"],
    ["Cape Verde", "CPV"],
    ["Turkey", "TUR"],
    ["KR", "KOR"],
  ])("matches %s to %s", (query, iso3) => {
    expect(searchCountries(query)[0]?.iso3).toBe(iso3);
  });

  it("normalises accents and punctuation and excludes the target", () => {
    expect(searchCountries("cote divoire")[0]?.iso3).toBe("CIV");
    expect(searchCountries("France", "FRA")).toEqual([]);
  });
});
