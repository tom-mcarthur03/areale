"use client";

import { useEffect, useMemo, useState } from "react";
import { geoEqualEarth, geoPath } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import type { CountrySummary, GeometryIndex } from "@/lib/types";
import { Flag } from "@/components/flag";
import { formatArea } from "@/lib/format";

type ComparisonMapProps = {
  target: CountrySummary;
  guess: CountrySummary;
  best?: CountrySummary;
  view: "side" | "overlay";
};

type Entry = { country: CountrySummary; role: "target" | "guess" | "best" };

function feature(geometry: Geometry): Feature {
  return { type: "Feature", properties: {}, geometry };
}

export function ComparisonMap({ target, guess, best, view }: ComparisonMapProps) {
  const [geometries, setGeometries] = useState<GeometryIndex | null>(null);
  const [loadError, setLoadError] = useState(false);
  const entries = useMemo<Entry[]>(() => [
    { country: target, role: "target" },
    { country: guess, role: "guess" },
    ...(best ? [{ country: best, role: "best" } as Entry] : []),
  ], [target, guess, best]);

  useEffect(() => {
    let active = true;
    fetch("/data/geometries.v1.json")
      .then((response) => {
        if (!response.ok) throw new Error("Geometry data unavailable");
        return response.json() as Promise<GeometryIndex>;
      })
      .then((data) => { if (active) setGeometries(data); })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, []);

  if (loadError) return <p className="map-state" role="status">Country shapes could not be loaded. The numerical result remains authoritative.</p>;
  if (!geometries) return <div className="map-state map-loading" role="status">Drawing equal-area comparison…</div>;

  const baseProjection = geoEqualEarth().scale(1).translate([0, 0]);
  const basePath = geoPath(baseProjection);
  const shapes = entries.map((entry) => {
    const geometry = geometries[entry.country.iso3];
    const bounds = basePath.bounds(feature(geometry));
    return {
      ...entry,
      geometry,
      bounds,
      width: Math.max(0.0001, bounds[1][0] - bounds[0][0]),
      height: Math.max(0.0001, bounds[1][1] - bounds[0][1]),
    };
  });
  const largestArea = Math.max(...entries.map((entry) => entry.country.areaKm2));
  const tinyCodes = new Set(entries.filter((entry) => largestArea / entry.country.areaKm2 > 2500).map((entry) => entry.country.iso3));
  const drawable = shapes.filter((shape) => !tinyCodes.has(shape.country.iso3));
  const panelCount = view === "side" ? shapes.length : 1;
  const panelWidth = 900 / panelCount;
  const maximumWidth = Math.max(...drawable.map((shape) => shape.width), 0.1);
  const maximumHeight = Math.max(...drawable.map((shape) => shape.height), 0.1);
  const commonScale = Math.min((panelWidth - 76) / maximumWidth, 210 / maximumHeight);

  return (
    <div className="map-wrap">
      <svg viewBox="0 0 900 360" role="img" aria-label={view === "side"
        ? "Countries shown side by side at the same equal-area scale"
        : "Countries overlaid at the same equal-area scale"}
      >
        {view === "side" && shapes.map((shape, index) => {
          const centerX = panelWidth * index + panelWidth / 2;
          const centerY = 155;
          const tiny = tinyCodes.has(shape.country.iso3);
          const projection = geoEqualEarth().scale(commonScale).translate([
            centerX - commonScale * (shape.bounds[0][0] + shape.bounds[1][0]) / 2,
            centerY - commonScale * (shape.bounds[0][1] + shape.bounds[1][1]) / 2,
          ]);
          const path = geoPath(projection)(feature(shape.geometry)) ?? undefined;
          return (
            <g key={shape.country.iso3} className={`shape-${shape.role}`}>
              {index > 0 && <line className="map-divider" x1={panelWidth * index} x2={panelWidth * index} y1="42" y2="265" />}
              {tiny ? <circle className="tiny-dot" cx={centerX} cy={centerY} r="10" /> : <path d={path} />}
              <text className="map-country-label" x={centerX} y="303" textAnchor="middle">{shape.country.name}</text>
              <text className="map-area-label" x={centerX} y="328" textAnchor="middle">{formatArea(shape.country.areaKm2)} km²</text>
            </g>
          );
        })}
        {view === "overlay" && shapes.map((shape) => {
          const centerX = 450;
          const centerY = 155;
          const tiny = tinyCodes.has(shape.country.iso3);
          const projection = geoEqualEarth().scale(commonScale).translate([
            centerX - commonScale * (shape.bounds[0][0] + shape.bounds[1][0]) / 2,
            centerY - commonScale * (shape.bounds[0][1] + shape.bounds[1][1]) / 2,
          ]);
          const path = geoPath(projection)(feature(shape.geometry)) ?? undefined;
          return (
            <g key={shape.country.iso3} className={`shape-${shape.role}`}>
              {tiny ? <circle className="tiny-dot" cx={centerX} cy={centerY} r="10" /> : <path d={path} />}
            </g>
          );
        })}
      </svg>
      {view === "overlay" && (
        <div className="map-legend" aria-label="Map legend">
          {entries.map((entry) => (
            <span key={entry.country.iso3}><i className={`legend-${entry.role}`} /> <Flag code={entry.country.iso2} name={entry.country.name} /> {entry.country.name}</span>
          ))}
        </div>
      )}
      {tinyCodes.size > 0 && (
        <p className="tiny-note">Shown as a dot because it is too small to display clearly at this scale.</p>
      )}
    </div>
  );
}
