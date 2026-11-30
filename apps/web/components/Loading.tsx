import { Loader2 } from "lucide-react";

export function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-full min-h-48 items-center justify-center"
    >
      <Loader2
        className="size-8 animate-spin text-indigo-500"
        aria-hidden="true"
      />
      <span className="sr-only">Loading...</span>
    </div>
  );
}
