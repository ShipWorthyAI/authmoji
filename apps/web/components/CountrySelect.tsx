"use client";

import { Button } from "@shipworthy/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@shipworthy/ui/components/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@shipworthy/ui/components/popover";
import { cn } from "@shipworthy/ui/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import { memo, useCallback, useState } from "react";

import { countries } from "@/lib/countries";

export type Country = (typeof countries)[number];

const COUNTRY_OPTIONS = countries.map((country) => ({
  country,
  searchValue: `${country.countryNameEn} +${country.countryCallingCode} ${country.countryCode}`,
}));

interface CountryOptionProps {
  country: Country;
  searchValue: string;
  isSelected: boolean;
  onSelect: (country: Country) => void;
}

const CountryOption = memo(function CountryOption({
  country,
  searchValue,
  isSelected,
  onSelect,
}: CountryOptionProps) {
  const handleSelect = useCallback(() => {
    onSelect(country);
  }, [country, onSelect]);

  return (
    <CommandItem
      value={searchValue}
      onSelect={handleSelect}
      className="flex items-center gap-2"
    >
      <span className="text-lg leading-none" aria-hidden="true">
        {country.flag}
      </span>
      <span className="min-w-0 flex-1 truncate">{country.countryNameEn}</span>
      <span className="text-muted-foreground text-xs">
        +{country.countryCallingCode}
      </span>
      <Check
        className={cn(
          "text-indigo-600",
          isSelected ? "opacity-100" : "opacity-0"
        )}
        aria-hidden="true"
      />
    </CommandItem>
  );
});

export interface CountrySelectProps {
  value: Country;
  onChange: (country: Country) => void;
  className?: string;
}

export const CountrySelect = memo(function CountrySelect({
  value,
  onChange,
  className,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);

  const handleSelect = useCallback(
    (country: Country) => {
      onChange(country);
      setOpen(false);
    },
    [onChange]
  );

  return (
    <div
      className={cn("absolute inset-y-0 left-0 flex items-center", className)}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            role="combobox"
            aria-expanded={open}
            aria-label="Select country"
            className="h-full gap-1 px-2.5 font-normal hover:bg-transparent"
          >
            <span className="text-xl leading-none" aria-hidden="true">
              {value.flag}
            </span>
            <span className="text-foreground text-sm font-medium">
              +{value.countryCallingCode}
            </span>
            <ChevronDown
              className="text-muted-foreground"
              data-icon="inline-end"
              aria-hidden="true"
            />
          </Button>
        </PopoverTrigger>

        <PopoverContent align="start" className="w-72 p-0">
          {open ? (
            <Command>
              <CommandInput placeholder="Search country or code..." />
              <CommandList>
                <CommandEmpty>No country found.</CommandEmpty>
                <CommandGroup>
                  {COUNTRY_OPTIONS.map(({ country, searchValue }) => (
                    <CountryOption
                      key={country.countryCode}
                      country={country}
                      searchValue={searchValue}
                      isSelected={country.countryCode === value.countryCode}
                      onSelect={handleSelect}
                    />
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          ) : null}
        </PopoverContent>
      </Popover>
    </div>
  );
});
