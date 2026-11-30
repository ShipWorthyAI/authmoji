"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@shipworthy/ui/components/select";
import { memo, useCallback } from "react";

const filters = [
  { label: "Last 7 Days", value: "7" },
  { label: "Last 14 Days", value: "14" },
] as const;

const FILTER_CONTENT = (
  <SelectContent>
    <SelectGroup>
      {filters.map((filter) => (
        <SelectItem key={filter.value} value={filter.value}>
          {filter.label}
        </SelectItem>
      ))}
    </SelectGroup>
  </SelectContent>
);

export interface DashboardFilterProps {
  value: number;
  onChange: (days: number) => void;
}

export const DashboardFilter = memo(function DashboardFilter({
  value,
  onChange,
}: DashboardFilterProps) {
  const handleValueChange = useCallback(
    (nextValue: string) => onChange(Number(nextValue)),
    [onChange]
  );

  return (
    <Select value={String(value)} onValueChange={handleValueChange}>
      <SelectTrigger className="bg-background w-36" aria-label="Date range">
        <SelectValue placeholder="Select range" />
      </SelectTrigger>
      {FILTER_CONTENT}
    </Select>
  );
});

export default DashboardFilter;
