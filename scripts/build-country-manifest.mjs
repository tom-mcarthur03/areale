import fs from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import countries from "world-countries";

const root = process.cwd();
const worldBankArchive = path.join(
  root,
  "data/raw/API_AG.LND.TOTL.K2_DS2_en_csv_v2_249.zip",
);
const output = path.join(root, "data/country-manifest.v1.json");

const displayNames = {
  BOL: "Bolivia",
  BRN: "Brunei",
  CPV: "Cabo Verde",
  CIV: "Côte d’Ivoire",
  COD: "Democratic Republic of the Congo",
  COG: "Republic of the Congo",
  IRN: "Iran",
  KOR: "South Korea",
  LAO: "Laos",
  FSM: "Micronesia",
  MDA: "Moldova",
  PRK: "North Korea",
  RUS: "Russia",
  SYR: "Syria",
  TZA: "Tanzania",
  TUR: "Türkiye",
  GBR: "United Kingdom",
  USA: "United States",
  VAT: "Vatican City",
  VEN: "Venezuela",
  VNM: "Vietnam",
  PSE: "Palestine",
};

const requiredAliases = {
  BOL: ["Bolivia, Plurinational State of"],
  BRN: ["Brunei Darussalam"],
  CPV: ["Cape Verde"],
  CIV: ["Ivory Coast", "Cote d'Ivoire"],
  COD: ["DR Congo", "DRC", "Congo-Kinshasa"],
  COG: ["Congo", "Congo-Brazzaville"],
  CZE: ["Czech Republic"],
  FSM: ["Federated States of Micronesia"],
  KOR: ["Republic of Korea", "Korea, Republic of"],
  LAO: ["Lao PDR"],
  MDA: ["Republic of Moldova"],
  MKD: ["Macedonia", "FYROM"],
  MMR: ["Burma"],
  PRK: ["Democratic People's Republic of Korea", "DPRK"],
  PSE: ["State of Palestine", "West Bank and Gaza"],
  SWZ: ["Swaziland"],
  TLS: ["East Timor"],
  TUR: ["Turkey", "Turkiye"],
  VAT: ["Holy See", "Vatican"],
};

function parseCsvRow(line) {
  const values = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && quoted && line[index + 1] === '"') {
      current += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  values.push(current);
  return values;
}

function readWorldBankNames() {
  const zip = new AdmZip(worldBankArchive);
  const dataEntry = zip
    .getEntries()
    .find((entry) => /^API_.*\.csv$/.test(entry.entryName));
  if (!dataEntry) throw new Error("World Bank data CSV was not found in the supplied archive.");
  const lines = dataEntry.getData().toString("utf8").split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith('"Country Name"'));
  if (headerIndex < 0) throw new Error("World Bank CSV header was not found.");
  const names = new Map();
  for (const line of lines.slice(headerIndex + 1)) {
    if (!line.trim()) continue;
    const row = parseCsvRow(line);
    names.set(row[1], row[0]);
  }
  return names;
}

const worldBankNames = readWorldBankNames();
const playable = countries
  .filter((country) => country.unMember || country.cca3 === "PSE")
  .map((country) => {
    const iso3 = country.cca3;
    const name = displayNames[iso3] ?? country.name.common;
    const aliases = [
      ...(requiredAliases[iso3] ?? []),
      ...country.altSpellings,
    ]
      .map((alias) => alias.trim())
      .filter(
        (alias, index, all) =>
          alias &&
          alias.length <= 60 &&
          alias.toLocaleLowerCase("en") !== name.toLocaleLowerCase("en") &&
          all.findIndex(
            (candidate) =>
              candidate.toLocaleLowerCase("en") === alias.toLocaleLowerCase("en"),
          ) === index,
      );

    return {
      name,
      iso2: country.cca2,
      iso3,
      worldBank: iso3 === "VAT"
        ? null
        : { code: iso3, sourceName: worldBankNames.get(iso3) ?? null },
      region: country.region,
      subregion: country.subregion,
      aliases,
      flagCode: country.cca2.toLowerCase(),
      geometryKey: iso3,
      facts: [],
      ...(iso3 === "VAT"
        ? { manualAreaKm2: 0.49, manualAreaNote: "Manual Vatican City supplement required by the Areale specification." }
        : {}),
    };
  })
  .sort((left, right) => left.name.localeCompare(right.name, "en"));

if (playable.length !== 195) {
  throw new Error(`Expected 195 playable countries, found ${playable.length}.`);
}

const unique = (field) => new Set(playable.map((country) => country[field])).size;
if (unique("iso2") !== 195 || unique("iso3") !== 195) {
  throw new Error("The canonical manifest contains duplicate ISO codes.");
}

await fs.writeFile(output, `${JSON.stringify(playable, null, 2)}\n`, "utf8");
console.log(`Wrote ${playable.length} canonical countries to ${path.relative(root, output)}.`);
