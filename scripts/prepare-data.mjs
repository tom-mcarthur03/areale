import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import AdmZip from "adm-zip";
import { geoArea } from "d3-geo";
import * as shapefile from "shapefile";

const root = process.cwd();
const paths = {
  manifest: path.join(root, "data/country-manifest.v1.json"),
  worldBank: path.join(root, "data/raw/API_AG.LND.TOTL.K2_DS2_en_csv_v2_249.zip"),
  naturalEarth: path.join(root, "data/raw/ne_50m_admin_0_countries_v5.1.1.zip"),
  exceptions: path.join(root, "data/geometry-exceptions.v1.json"),
  countries: path.join(root, "data/processed/countries.v1.json"),
  geometries: path.join(root, "public/data/geometries.v1.json"),
  report: path.join(root, "data/processed/validation-report.v1.json"),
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

function readWorldBankAreas() {
  const zip = new AdmZip(paths.worldBank);
  const dataEntry = zip.getEntries().find((entry) => /^API_.*\.csv$/.test(entry.entryName));
  if (!dataEntry) throw new Error("World Bank data CSV was not found in the supplied archive.");
  const lines = dataEntry.getData().toString("utf8").split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith('"Country Name"'));
  if (headerIndex < 0) throw new Error("World Bank CSV header was not found.");
  const header = parseCsvRow(lines[headerIndex]);
  const byCode = new Map();
  for (const line of lines.slice(headerIndex + 1)) {
    if (!line.trim()) continue;
    const row = parseCsvRow(line);
    for (let index = row.length - 1; index >= 4; index -= 1) {
      const value = Number(row[index]);
      if (row[index] !== "" && Number.isFinite(value) && value > 0) {
        byCode.set(row[1], {
          sourceName: row[0],
          code: row[1],
          areaKm2: value,
          sourceYear: Number(header[index]),
        });
        break;
      }
    }
  }
  return byCode;
}

function polygonParts(geometry) {
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function roundCoordinates(value) {
  if (typeof value === "number") return Number(value.toFixed(4));
  return value.map(roundCoordinates);
}

function cleanGeometry(parts, iso3, exceptions) {
  const measured = parts.map((coordinates) => ({
    coordinates,
    area: geoArea({ type: "Polygon", coordinates }),
  }));
  const total = measured.reduce((sum, part) => sum + part.area, 0);
  const threshold = exceptions.countries[iso3]?.minimumComponentShare
    ?? exceptions.defaultMinimumComponentShare;
  const retained = measured.filter((part) => total === 0 || part.area / total >= threshold);
  const chosen = retained.length > 0 ? retained : measured.sort((a, b) => b.area - a.area).slice(0, 1);
  const coordinates = chosen.map((part) => roundCoordinates(part.coordinates));
  return {
    geometry: coordinates.length === 1
      ? { type: "Polygon", coordinates: coordinates[0] }
      : { type: "MultiPolygon", coordinates },
    inputComponents: measured.length,
    retainedComponents: chosen.length,
    threshold,
  };
}

function codesForFeature(feature) {
  const properties = feature.properties ?? {};
  return new Set([
    properties.ADM0_A3,
    properties.ISO_A3,
    properties.ISO_A3_EH,
    properties.ADM0_A3_US,
    properties.WB_A3,
    properties.GU_A3,
    properties.SU_A3,
    properties.BRK_A3,
  ].filter(Boolean));
}

async function readNaturalEarthFeatures() {
  const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "areale-ne-"));
  try {
    new AdmZip(paths.naturalEarth).extractAllTo(temporaryDirectory, true);
    const shapefilePath = path.join(temporaryDirectory, "ne_50m_admin_0_countries.shp");
    const collection = await shapefile.read(shapefilePath);
    return collection.features;
  } finally {
    await fs.rm(temporaryDirectory, { recursive: true, force: true });
  }
}

const manifest = JSON.parse(await fs.readFile(paths.manifest, "utf8"));
const exceptions = JSON.parse(await fs.readFile(paths.exceptions, "utf8"));
const worldBankAreas = readWorldBankAreas();
const features = await readNaturalEarthFeatures();
const geometryAliases = { PSE: ["PSE", "PSX"] };

const rawByIso3 = new Map();
for (const country of manifest) {
  const acceptedCodes = new Set(geometryAliases[country.iso3] ?? [country.geometryKey]);
  const matches = features.filter((feature) => {
    const codes = codesForFeature(feature);
    return [...acceptedCodes].some((code) => codes.has(code));
  });
  rawByIso3.set(country.iso3, matches.flatMap((feature) => polygonParts(feature.geometry)));
}

// Natural Earth does not include a usable polygon for the Vatican at this scale.
rawByIso3.set("VAT", [[[
  [12.4502, 41.9014], [12.4576, 41.9014], [12.4576, 41.9067],
  [12.4502, 41.9067], [12.4502, 41.9014],
]]]);

const enriched = manifest.map((country) => {
  const source = country.iso3 === "VAT"
    ? { sourceName: "Vatican City", code: null, areaKm2: country.manualAreaKm2, sourceYear: null }
    : worldBankAreas.get(country.worldBank?.code);
  if (!source || !Number.isFinite(source.areaKm2) || source.areaKm2 <= 0) {
    throw new Error(`No valid positive land area for ${country.name} (${country.iso3}).`);
  }
  const parts = rawByIso3.get(country.iso3) ?? [];
  if (parts.length === 0) {
    throw new Error(`No valid geometry for ${country.name} (${country.iso3}).`);
  }
  return { ...country, ...source };
});

const byLogArea = [...enriched].sort((a, b) => Math.log10(a.areaKm2) - Math.log10(b.areaKm2));
const bandByIso3 = new Map(byLogArea.map((country, index) => [
  country.iso3,
  Math.min(4, Math.floor(index * 5 / byLogArea.length)),
]));
const microstates = new Set(byLogArea.slice(0, 12).map((country) => country.iso3));

const processedCountries = enriched.map((country) => {
  const differences = enriched
    .filter((candidate) => candidate.iso3 !== country.iso3)
    .map((candidate) => ({
      iso3: candidate.iso3,
      difference: Math.abs(candidate.areaKm2 - country.areaKm2),
    }))
    .sort((left, right) => left.difference - right.difference || left.iso3.localeCompare(right.iso3));
  const minimum = differences[0].difference;
  return {
    name: country.name,
    iso2: country.iso2,
    iso3: country.iso3,
    worldBank: country.worldBank,
    region: country.region,
    subregion: country.subregion,
    aliases: country.aliases,
    flagCode: country.flagCode,
    geometryKey: country.geometryKey,
    facts: country.facts,
    areaKm2: country.areaKm2,
    sourceYear: country.sourceYear,
    sourceName: country.sourceName,
    areaBand: bandByIso3.get(country.iso3),
    microstate: microstates.has(country.iso3),
    closestIso3: differences.filter((entry) => entry.difference === minimum).map((entry) => entry.iso3),
  };
});

const geometries = {};
const geometryReport = [];
for (const country of processedCountries) {
  const cleaned = cleanGeometry(rawByIso3.get(country.iso3), country.iso3, exceptions);
  geometries[country.iso3] = cleaned.geometry;
  geometryReport.push({ iso3: country.iso3, ...cleaned, geometry: undefined });
}

const missingSourceNames = processedCountries
  .filter((country) => country.iso3 !== "VAT" && country.worldBank?.sourceName !== country.sourceName)
  .map((country) => country.iso3);

const report = {
  generatedAt: new Date().toISOString(),
  dataVersion: "world-bank-AG.LND.TOTL.K2-v2-249-areale-1",
  geometryVersion: "natural-earth-5.1.1-50m-areale-1",
  countryCount: processedCountries.length,
  areaSourceYears: [...new Set(processedCountries.map((country) => country.sourceYear).filter(Boolean))].sort(),
  manualSupplements: [
    { iso3: "VAT", areaKm2: 0.49, geometry: "Manually supplied local polygon marker." },
    { iso3: "PSE", mapping: "World Bank PSE / West Bank and Gaza to Palestine; Natural Earth PSE/PSX mapping." },
  ],
  missingValues: [],
  duplicateMappings: [],
  sourceNameMismatches: missingSourceNames,
  geometryExceptions: exceptions,
  geometryComponents: geometryReport,
  naturalEarthSha256: "5FED433373581FA648920435F937D95F2D3C0200E067409C6478DCDF1B853139",
};

await fs.mkdir(path.dirname(paths.countries), { recursive: true });
await fs.mkdir(path.dirname(paths.geometries), { recursive: true });
await Promise.all([
  fs.writeFile(paths.countries, `${JSON.stringify(processedCountries)}\n`, "utf8"),
  fs.writeFile(paths.geometries, `${JSON.stringify(geometries)}\n`, "utf8"),
  fs.writeFile(paths.report, `${JSON.stringify(report, null, 2)}\n`, "utf8"),
]);

console.log(`Prepared ${processedCountries.length} countries and ${Object.keys(geometries).length} geometries.`);
console.log(`World Bank source years: ${report.areaSourceYears.join(", ")}.`);
