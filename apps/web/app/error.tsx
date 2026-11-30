"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center p-4 font-sans antialiased select-none">
      <Card
        emoji="⚠️"
        title="Something went wrong"
        subtitle="An unexpected error occurred. Please try again."
      >
        <Button className="mt-6" type="button" onClick={() => reset()}>
          Try again
        </Button>
      </Card>
    </main>
  );
}
