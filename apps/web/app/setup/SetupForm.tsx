"use client";

import { Input } from "@shipworthy/ui/components/input";
import { Label } from "@shipworthy/ui/components/label";
import { cn } from "@shipworthy/ui/lib/utils";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { isEmailValid } from "@/lib/email";

export function SetupForm({ defaultEmail }: { defaultEmail: string }) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState(defaultEmail);
  const [accountName, setAccountName] = useState("");
  const [accountDomain, setAccountDomain] = useState("");

  const trimmedEmail = email.trim();
  const trimmedName = accountName.trim();
  const trimmedDomain = accountDomain.trim();
  const isValidEmail = Boolean(trimmedEmail && isEmailValid(trimmedEmail));
  const isValid = Boolean(isValidEmail && trimmedName && trimmedDomain);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValid || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/accounts", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmedEmail,
          name: trimmedName,
          domain: trimmedDomain,
        }),
      });

      if (response.ok) {
        router.push("/dashboard");
        return;
      }

      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(data?.message ?? "Failed to create account. Please try again.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred. Please try again."
      );
    }

    setIsSubmitting(false);
  };

  return (
    <Card
      emoji="🏁"
      title="Create Project"
      subtitle="Provide your company name, email, and domain"
    >
      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        className="mt-8 flex w-72 flex-col gap-4"
        noValidate
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Company name</Label>
          <Input
            type="text"
            id="name"
            name="name"
            autoComplete="organization"
            placeholder="Company name"
            required
            autoFocus
            value={accountName}
            onChange={(e) => setAccountName(e.currentTarget.value)}
            className={cn(
              "h-12 px-4 text-base md:text-sm",
              trimmedName &&
                "border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20"
            )}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            type="email"
            id="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            aria-invalid={Boolean(trimmedEmail && !isValidEmail) || undefined}
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            className={cn(
              "h-12 px-4 text-base md:text-sm",
              isValidEmail &&
                "border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20"
            )}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="domain">Domain</Label>
          <Input
            type="text"
            id="domain"
            name="domain"
            placeholder="www.example.com"
            required
            value={accountDomain}
            onChange={(e) => setAccountDomain(e.currentTarget.value)}
            className={cn(
              "h-12 px-4 text-base md:text-sm",
              trimmedDomain &&
                "border-emerald-500 focus-visible:border-emerald-500 focus-visible:ring-emerald-500/20"
            )}
          />
        </div>

        {error ? (
          <p role="alert" className="text-destructive text-center text-sm">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          className="mt-2"
          disabled={!isValid || isSubmitting}
        >
          {isSubmitting ? "Creating..." : "Create"}
        </Button>
      </form>
    </Card>
  );
}
