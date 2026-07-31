import { publicCountries } from "@/lib/countries";
import type { PublicCountry } from "@/lib/types";

export function normaliseSearch(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function searchCountries(
  query: string,
  excludedIso3?: string,
  limit = 8,
  pool: PublicCountry[] = publicCountries,
): PublicCountry[] {
  const needle = normaliseSearch(query);
  if (!needle) return [];
  const compactNeedle = needle.replace(/\s/g, "");
  return pool
    .filter((country) => country.iso3 !== excludedIso3)
    .map((country) => {
      const terms = [country.name, country.iso2, country.iso3, ...country.aliases].map(normaliseSearch);
      const compactTerms = terms.map((term) => term.replace(/\s/g, ""));
      const exact = terms.some((term) => term === needle) || compactTerms.some((term) => term === compactNeedle);
      const prefix = terms.some((term) => term.startsWith(needle)) || compactTerms.some((term) => term.startsWith(compactNeedle));
      const contains = terms.some((term) => term.includes(needle)) || compactTerms.some((term) => term.includes(compactNeedle));
      return { country, rank: exact ? 0 : prefix ? 1 : contains ? 2 : 9 };
    })
    .filter((entry) => entry.rank < 9)
    .sort((left, right) => left.rank - right.rank || left.country.name.localeCompare(right.country.name))
    .slice(0, limit)
    .map((entry) => entry.country);
}
