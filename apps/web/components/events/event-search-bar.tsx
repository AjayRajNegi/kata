"use client";

import type { EventCategory } from "@repo/types";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { CATEGORY_LABELS } from "@/lib/format";

interface Filters {
  name: string;
  venue: string;
  category: EventCategory | "";
  dateFrom: string;
  dateTo: string;
  priceMin: string;
  priceMax: string;
}

const EMPTY_FILTERS: Filters = {
  name: "",
  venue: "",
  category: "",
  dateFrom: "",
  dateTo: "",
  priceMin: "",
  priceMax: "",
};

/**
 * Builds the query string for GET /api/events/search. Date inputs are
 * calendar days in the user's time zone: "from" starts at 00:00 and "to"
 * includes the whole day.
 */
function toSearchParams(filters: Filters): string {
  const params = new URLSearchParams();
  const name = filters.name.trim();
  const venue = filters.venue.trim();
  if (name) params.set("name", name);
  if (venue) params.set("venue", venue);
  if (filters.category) params.set("category", filters.category);
  if (filters.dateFrom) {
    params.set(
      "dateFrom",
      new Date(`${filters.dateFrom}T00:00:00`).toISOString(),
    );
  }
  if (filters.dateTo) {
    params.set(
      "dateTo",
      new Date(`${filters.dateTo}T23:59:59.999`).toISOString(),
    );
  }
  if (filters.priceMin) params.set("priceMin", filters.priceMin);
  if (filters.priceMax) params.set("priceMax", filters.priceMax);
  return params.toString();
}

interface EventSearchBarProps {
  /** Called with the search query string (possibly empty) on submit. */
  onSearch: (query: string) => void;
  /** Called when the filters are cleared, to go back to the plain listing. */
  onReset: () => void;
  disabled?: boolean;
}

export function EventSearchBar({
  onSearch,
  onReset,
  disabled,
}: EventSearchBarProps) {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  const update = (key: keyof Filters) => (e: { target: { value: string } }) =>
    setFilters((prev) => ({ ...prev, [key]: e.target.value }));

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSearch(toSearchParams(filters));
  }

  function handleReset() {
    setFilters(EMPTY_FILTERS);
    onReset();
  }

  return (
    <form
      role="search"
      aria-label="Search events"
      onSubmit={handleSubmit}
      className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="grid gap-2">
        <Label htmlFor="search-name">Name</Label>
        <Input
          id="search-name"
          value={filters.name}
          onChange={update("name")}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="search-venue">Venue</Label>
        <Input
          id="search-venue"
          value={filters.venue}
          onChange={update("venue")}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="search-category">Category</Label>
        <NativeSelect
          id="search-category"
          className="w-full"
          value={filters.category}
          onChange={update("category")}
        >
          <NativeSelectOption value="">Any category</NativeSelectOption>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Price</legend>
        <div className="flex items-center gap-2">
          <Input
            aria-label="Minimum price"
            placeholder="Min"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={filters.priceMin}
            onChange={update("priceMin")}
          />
          <span aria-hidden="true">–</span>
          <Input
            aria-label="Maximum price"
            placeholder="Max"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={filters.priceMax}
            onChange={update("priceMax")}
          />
        </div>
      </fieldset>
      <div className="grid gap-2">
        <Label htmlFor="search-date-from">From date</Label>
        <Input
          id="search-date-from"
          type="date"
          value={filters.dateFrom}
          onChange={update("dateFrom")}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="search-date-to">To date</Label>
        <Input
          id="search-date-to"
          type="date"
          value={filters.dateTo}
          onChange={update("dateTo")}
        />
      </div>
      <div className="flex items-end gap-2 sm:col-span-2">
        <Button type="submit" disabled={disabled}>
          Search
        </Button>
        <Button type="button" variant="outline" onClick={handleReset}>
          Clear
        </Button>
      </div>
    </form>
  );
}
