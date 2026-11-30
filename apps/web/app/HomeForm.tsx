"use client";

import { Input } from "@shipworthy/ui/components/input";
import { cn } from "@shipworthy/ui/lib/utils";
import examples from "libphonenumber-js/examples.mobile.json";
import {
  type CountryCode,
  getExampleNumber,
  isSupportedCountry,
  isValidPhoneNumber,
} from "libphonenumber-js/mobile";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { CountrySelect } from "@/components/CountrySelect";
import { useCreateSequence } from "@/hooks/sequences";
import { countries, type Country } from "@/lib/countries";

const DEFAULT_COUNTRY: Country =
  countries.find((country) => country.countryCode === "US") ?? countries[0];
const FALLBACK_PLACEHOLDER = "(201) 555-0123";
const NON_DIGIT_REGEX = /[^0-9]/g;
const WHITESPACE_REGEX = /\s+/g;
const placeholderCache = new Map<CountryCode, string>();

function getPhonePlaceholder(countryCode: CountryCode): string {
  const cached = placeholderCache.get(countryCode);
  if (cached !== undefined) {
    return cached;
  }

  const example = isSupportedCountry(countryCode)
    ? getExampleNumber(countryCode, examples)
    : getExampleNumber("US", examples);
  const formatted = example?.formatNational() ?? FALLBACK_PLACEHOLDER;
  placeholderCache.set(countryCode, formatted);
  return formatted;
}

export function HomeForm() {
  const router = useRouter();
  const createSequence = useCreateSequence();
  const { reset: resetCreateSequence } = createSequence;
  const [selectedCountry, setSelectedCountry] =
    useState<Country>(DEFAULT_COUNTRY);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [showValidationError, setShowValidationError] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hasCreateErrorRef = useRef(false);
  hasCreateErrorRef.current = Boolean(createSequence.error);

  const sanitizedNumber = phoneNumber.replace(NON_DIGIT_REGEX, "");
  const selectedCountryCode = selectedCountry.countryCode as CountryCode;
  const selectedCallingCode = selectedCountry.countryCallingCode.replace(
    WHITESPACE_REGEX,
    ""
  );

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [selectedCountryCode]);

  const isValid = useMemo(() => {
    if (!sanitizedNumber) {
      return false;
    }

    return isValidPhoneNumber(
      `+${selectedCallingCode}${sanitizedNumber}`,
      selectedCountryCode
    );
  }, [sanitizedNumber, selectedCountryCode, selectedCallingCode]);

  const hasInvalidInput = Boolean(sanitizedNumber && !isValid);
  const isDisabled =
    !isValid || createSequence.isPending || createSequence.isSuccess;

  const placeholder = useMemo(
    () => getPhonePlaceholder(selectedCountryCode),
    [selectedCountryCode]
  );

  const handleCountryChange = useCallback(
    (country: Country) => {
      setSelectedCountry(country);
      if (hasCreateErrorRef.current) {
        resetCreateSequence();
      }
    },
    [resetCreateSequence]
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValid) {
      setShowValidationError(true);
      return;
    }

    if (createSequence.isPending || createSequence.isSuccess) {
      return;
    }

    createSequence.mutate(
      { tel: `${selectedCallingCode}${sanitizedNumber}` },
      {
        onSuccess: ({ sequence_id }) => {
          router.push(`/verify/${sequence_id}`);
        },
      }
    );
  };

  return (
    <Card
      emoji="🔑"
      title="Sign in with your mobile number"
      subtitle="You'll receive a unique Authmoji sequence"
    >
      <form
        onSubmit={handleSubmit}
        className="mt-8 flex w-72 flex-col gap-6"
        noValidate
      >
        <div className="relative w-full">
          <CountrySelect
            value={selectedCountry}
            onChange={handleCountryChange}
          />

          <label htmlFor="phone-number" className="sr-only">
            Mobile number
          </label>
          <Input
            ref={inputRef}
            type="tel"
            inputMode="tel"
            name="phone-number"
            id="phone-number"
            autoComplete="tel-national"
            aria-invalid={hasInvalidInput || undefined}
            className={cn(
              "h-14 py-4 pr-3 text-base md:text-base",
              selectedCountry.countryCallingCode.length > 2 ? "pl-28" : "pl-24",
              isValid &&
                "border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20",
              hasInvalidInput &&
                "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20"
            )}
            placeholder={placeholder}
            value={phoneNumber}
            onChange={(e) => {
              setPhoneNumber(e.currentTarget.value);
              if (showValidationError) {
                setShowValidationError(false);
              }
              if (createSequence.error) {
                createSequence.reset();
              }
            }}
            onBlur={() => {
              if (sanitizedNumber && !isValid) {
                setShowValidationError(true);
              }
            }}
          />
        </div>

        {createSequence.error ? (
          <p role="alert" className="text-destructive text-center text-sm">
            {createSequence.error.message}
          </p>
        ) : showValidationError && hasInvalidInput ? (
          <p role="alert" className="text-destructive text-center text-sm">
            Please enter a valid mobile number for{" "}
            {selectedCountry.countryNameEn}.
          </p>
        ) : null}

        <Button type="submit" disabled={isDisabled}>
          {createSequence.isPending ? "Sending..." : "Submit"}
        </Button>
      </form>
    </Card>
  );
}
