"use client";

import { Input } from "@shipworthy/ui/components/input";
import { Label } from "@shipworthy/ui/components/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@shipworthy/ui/components/tabs";
import { cn } from "@shipworthy/ui/lib/utils";
import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js/mobile";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useMemo, useState } from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { CountrySelect } from "@/components/CountrySelect";
import { authClient } from "@/lib/auth-client";
import { countries, type Country } from "@/lib/countries";
import { isEmailValid } from "@/lib/email";

const DEFAULT_COUNTRY: Country =
  countries.find((country) => country.countryCode === "US") ?? countries[0];
const NON_DIGIT_REGEX = /[^0-9]/g;
const WHITESPACE_REGEX = /\s+/g;

interface AuthmojiSignInResponse {
  authmojiRedirect?: boolean;
  twoFactorRedirect?: boolean;
  methods?: string[];
  twoFactorMethods?: string[];
}

export function HomeForm() {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");

  return (
    <Card
      emoji="🔑"
      title={mode === "sign-in" ? "Sign in to Authmoji" : "Create your account"}
      subtitle={
        mode === "sign-in"
          ? "Secured with Better Auth & @authmoji/better-auth"
          : "Try self-hosted emoji OTP & TOTP two-factor authentication"
      }
    >
      <Tabs
        value={mode}
        onValueChange={(value) => setMode(value as "sign-in" | "sign-up")}
        className="mt-6 w-72"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="sign-in">Sign in</TabsTrigger>
          <TabsTrigger value="sign-up">Sign up</TabsTrigger>
        </TabsList>

        <TabsContent value="sign-in" className="mt-5">
          <SignInForm />
        </TabsContent>

        <TabsContent value="sign-up" className="mt-5">
          <SignUpForm />
        </TabsContent>
      </Tabs>
    </Card>
  );
}

function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  const trimmedEmail = email.trim();
  const isValid = Boolean(
    trimmedEmail && isEmailValid(trimmedEmail) && password.length > 0
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || isPending) {
      return;
    }

    setIsPending(true);
    setError("");

    try {
      const result = await authClient.signIn.email({
        email: trimmedEmail,
        password,
      });

      if (result.error) {
        setError(result.error.message || "Invalid email or password.");
        setIsPending(false);
        return;
      }

      const data = result.data as AuthmojiSignInResponse | null;
      if (data?.authmojiRedirect || data?.twoFactorRedirect) {
        const methods = data.methods ?? data.twoFactorMethods ?? [];
        const query =
          methods.length > 0
            ? `?methods=${encodeURIComponent(methods.join(","))}`
            : "";
        router.push(`/verify${query}`);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
      setIsPending(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signin-email">Email</Label>
        <Input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          className="h-11 px-3.5 text-base md:text-sm"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signin-password">Password</Label>
        <Input
          id="signin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          className="h-11 px-3.5 text-base md:text-sm"
        />
      </div>

      {error ? (
        <p role="alert" className="text-destructive text-center text-sm">
          {error}
        </p>
      ) : null}

      <Button type="submit" className="mt-2" disabled={!isValid || isPending}>
        {isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

function SignUpForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedCountry, setSelectedCountry] =
    useState<Country>(DEFAULT_COUNTRY);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const sanitizedNumber = phoneNumber.replace(NON_DIGIT_REGEX, "");
  const selectedCountryCode = selectedCountry.countryCode as CountryCode;
  const selectedCallingCode = selectedCountry.countryCallingCode.replace(
    WHITESPACE_REGEX,
    ""
  );

  const isPhoneValid = useMemo(() => {
    if (!sanitizedNumber) {
      return true;
    }
    return isValidPhoneNumber(
      `+${selectedCallingCode}${sanitizedNumber}`,
      selectedCountryCode
    );
  }, [sanitizedNumber, selectedCallingCode, selectedCountryCode]);

  const isValid = Boolean(
    trimmedName &&
    trimmedEmail &&
    isEmailValid(trimmedEmail) &&
    password.length >= 8 &&
    isPhoneValid
  );

  const handleCountryChange = useCallback((country: Country) => {
    setSelectedCountry(country);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || isPending) {
      return;
    }

    setIsPending(true);
    setError("");

    try {
      const tel = sanitizedNumber
        ? `${selectedCallingCode}${sanitizedNumber}`
        : undefined;

      const result = await authClient.signUp.email({
        name: trimmedName,
        email: trimmedEmail,
        password,
        ...(tel ? { tel } : {}),
      });

      if (result.error) {
        setError(result.error.message || "Failed to create account.");
        setIsPending(false);
        return;
      }

      router.push("/setup");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create account. Please try again."
      );
      setIsPending(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
      className="flex flex-col gap-3.5"
      noValidate
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-name">Name</Label>
        <Input
          id="signup-name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Ada Lovelace"
          required
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          className="h-11 px-3.5 text-base md:text-sm"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-email">Email</Label>
        <Input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          className="h-11 px-3.5 text-base md:text-sm"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-password">Password</Label>
        <Input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          className="h-11 px-3.5 text-base md:text-sm"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-phone">
          Mobile number{" "}
          <span className="text-muted-foreground font-normal">
            (optional, for SMS OTP)
          </span>
        </Label>
        <div className="relative w-full">
          <CountrySelect
            value={selectedCountry}
            onChange={handleCountryChange}
          />
          <Input
            id="signup-phone"
            name="tel"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(201) 555-0123"
            aria-invalid={
              Boolean(sanitizedNumber && !isPhoneValid) || undefined
            }
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.currentTarget.value)}
            className={cn(
              "h-11 pr-3 text-base md:text-sm",
              selectedCountry.countryCallingCode.length > 2 ? "pl-28" : "pl-24",
              sanitizedNumber &&
                !isPhoneValid &&
                "border-destructive focus-visible:border-destructive"
            )}
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-destructive text-center text-sm">
          {error}
        </p>
      ) : null}

      <Button type="submit" className="mt-2" disabled={!isValid || isPending}>
        {isPending ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
