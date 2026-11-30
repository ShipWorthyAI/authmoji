"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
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
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#eff4f8",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          color: "#0f172a",
          padding: "1rem",
        }}
      >
        <main
          style={{
            width: "100%",
            maxWidth: "28rem",
            backgroundColor: "#ffffff",
            borderRadius: "0.75rem",
            padding: "2.5rem",
            boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: "1rem",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: "6rem",
              height: "6rem",
              borderRadius: "9999px",
              backgroundColor: "#eff4f8",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "3rem",
            }}
          >
            ⚠️
          </div>
          <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600 }}>
            Something went wrong
          </h1>
          <p style={{ margin: 0, fontSize: "0.875rem", color: "#64748b" }}>
            An unexpected error occurred. Please try again.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: "0.5rem",
              width: "18rem",
              padding: "1rem",
              border: "none",
              borderRadius: "0.375rem",
              backgroundColor: "#6366f1",
              color: "#ffffff",
              fontSize: "1.125rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
