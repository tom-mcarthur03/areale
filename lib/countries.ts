import rawCountries from "@/data/processed/countries.v1.json";
import type { Country, PublicCountry } from "@/lib/types";

export const DATA_VERSION = "world-bank-AG.LND.TOTL.K2-v2-249-areale-1";
export const CURATION_VERSION = "areale-daily-v1";

export const countries = rawCountries as Country[];
export const countryByIso3 = new Map(countries.map((country) => [country.iso3, country]));
export const publicCountries: PublicCountry[] = countries.map(
  ({ name, iso2, iso3, aliases, flagCode }) => ({ name, iso2, iso3, aliases, flagCode }),
);

export function requireCountry(iso3: string): Country {
  const country = countryByIso3.get(iso3);
  if (!country) throw new Error(`Unknown country code: ${iso3}`);
  return country;
}
