import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";

export function register() {
  if (!process.env.SENTRY_DSN) {
    return;
  }

  if (
    process.env.NEXT_RUNTIME === "nodejs" ||
    process.env.NEXT_RUNTIME === "edge"
  ) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    });
  }
}

export const onRequestError: Instrumentation.onRequestError = (
  err,
  request,
  context
) => {
  if (process.env.SENTRY_DSN) {
    Sentry.captureRequestError(err, request, context);
  }
};
