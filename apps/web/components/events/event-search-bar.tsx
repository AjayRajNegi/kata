"use client";

import type { EventCategory } from "@repo/types";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { CATEGORY_LABELS } from "@/lib/format";
import {
  hasErrors,
  validateSearch,
  type FieldErrors,
  type SearchFormValues,
} from "@/lib/validation";

interface Filters extends SearchFormValues {
  name: string;
  venue: string;
  category: EventCategory | "";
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
  if (filters.priceMin.trim()) params.set("priceMin", filters.priceMin.trim());
  if (filters.priceMax.trim()) params.set("priceMax", filters.priceMax.trim());
  return params.toString();
}

interface EventSearchBarProps {
  /** Called with the search query string (possibly empty) on submit. */
  onSearch: (query: string) => void;
  /** Called when the filters are cleared, to go back to the plain listing. */
  onReset: () => void;
  /** A search is in flight. */
  pending?: boolean;
}

export function EventSearchBar({
  onSearch,
  onReset,
  pending,
}: EventSearchBarProps) {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [errors, setErrors] = useState<FieldErrors<keyof SearchFormValues>>({});

  const update = (key: keyof Filters) => (e: { target: { value: string } }) => {
    setFilters((prev) => ({ ...prev, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clientErrors = validateSearch(filters);
    setErrors(clientErrors);
    if (hasErrors(clientErrors)) return;
    onSearch(toSearchParams(filters));
  }

  function handleReset() {
    setFilters(EMPTY_FILTERS);
    setErrors({});
    onReset();
  }

  return (
    <form
      role="search"
      aria-label="Search events"
      onSubmit={handleSubmit}
      noValidate
      className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <FormField
        id="search-name"
        label="Name"
        value={filters.name}
        onChange={update("name")}
      />
      <FormField
        id="search-venue"
        label="Venue"
        value={filters.venue}
        onChange={update("venue")}
      />
      <div className="grid content-start gap-2">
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
      <div className="grid grid-cols-2 gap-2">
        <FormField
          id="search-price-min"
          label="Min price"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={filters.priceMin}
          onChange={update("priceMin")}
          error={errors.priceMin}
        />
        <FormField
          id="search-price-max"
          label="Max price"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={filters.priceMax}
          onChange={update("priceMax")}
          error={errors.priceMax}
        />
      </div>
      <FormField
        id="search-date-from"
        label="From date"
        type="date"
        value={filters.dateFrom}
        onChange={update("dateFrom")}
        error={errors.dateFrom}
      />
      <FormField
        id="search-date-to"
        label="To date"
        type="date"
        value={filters.dateTo}
        onChange={update("dateTo")}
        error={errors.dateTo}
      />
      <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
        <Button
          type="submit"
          disabled={pending}
          className="flex-1 sm:flex-none"
        >
          {pending ? <Spinner aria-hidden="true" /> : null}
          Search
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleReset}
          className="flex-1 sm:flex-none"
        >
          Clear
        </Button>
      </div>
    </form>
  );
}
