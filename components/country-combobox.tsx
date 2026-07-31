"use client";

import { useId, useMemo, useState } from "react";
import { searchCountries } from "@/lib/search";
import type { PublicCountry } from "@/lib/types";
import { Flag } from "@/components/flag";

type CountryComboboxProps = {
  targetIso3: string;
  onSelect: (country: PublicCountry | null) => void;
  disabled?: boolean;
};

export function CountryCombobox({ targetIso3, onSelect, disabled }: CountryComboboxProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<PublicCountry | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const suggestions = useMemo(
    () => searchCountries(query, targetIso3, 7),
    [query, targetIso3],
  );

  function choose(country: PublicCountry) {
    setSelected(country);
    setQuery(country.name);
    setOpen(false);
    onSelect(country);
  }

  return (
    <div className="combobox-wrap">
      <label className="sr-only" htmlFor={`${listId}-input`}>Guess a country</label>
      <div className="combobox-input-row">
        <span className="search-mark" aria-hidden="true">⌕</span>
        <input
          id={`${listId}-input`}
          className="combobox-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-activedescendant={open && suggestions[activeIndex] ? `${listId}-${suggestions[activeIndex].iso3}` : undefined}
          autoComplete="off"
          placeholder="Search for a country…"
          value={query}
          disabled={disabled}
          onFocus={() => setOpen(Boolean(query))}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(null);
            onSelect(null);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((index) => Math.min(index + 1, suggestions.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && open && suggestions[activeIndex]) {
              event.preventDefault();
              choose(suggestions[activeIndex]);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        {query && (
          <button
            className="combobox-clear"
            type="button"
            aria-label="Clear country"
            onClick={() => {
              setQuery("");
              setSelected(null);
              setOpen(false);
              onSelect(null);
            }}
          >×</button>
        )}
      </div>
      {open && suggestions.length > 0 && (
        <ul className="suggestions" id={listId} role="listbox" aria-label="Country suggestions">
          {suggestions.map((country, index) => (
            <li
              key={country.iso3}
              id={`${listId}-${country.iso3}`}
              role="option"
              aria-selected={selected?.iso3 === country.iso3}
              className={index === activeIndex ? "suggestion active" : "suggestion"}
              onMouseDown={(event) => {
                event.preventDefault();
                choose(country);
              }}
              onMouseEnter={() => setActiveIndex(index)}
            >
              <Flag code={country.flagCode} name={country.name} />
              <span>{country.name}</span>
              <small>{country.iso3}</small>
            </li>
          ))}
        </ul>
      )}
      {open && query && suggestions.length === 0 && (
        <p className="suggestions empty" role="status">No eligible country found.</p>
      )}
    </div>
  );
}
