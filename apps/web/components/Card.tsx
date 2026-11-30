import {
  Card as UiCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@shipworthy/ui/components/card";
import { cn } from "@shipworthy/ui/lib/utils";
import type { ReactNode } from "react";

const LOADING_SPINNER_RING = (
  <div
    className="absolute inset-0 z-10 animate-spin rounded-full border-4 border-transparent border-t-amber-400"
    aria-hidden="true"
  />
);

export interface CardProps {
  emoji: string;
  title: string;
  subtitle?: string;
  loading?: boolean;
  emojiClassname?: string;
  children?: ReactNode;
}

export function Card({
  emoji,
  title,
  subtitle,
  loading,
  emojiClassname,
  children,
}: CardProps) {
  return (
    <UiCard className="flex w-full max-w-md flex-col items-center gap-0 rounded-xl border-0 p-10 shadow-md sm:p-16">
      <CardHeader className="flex w-full flex-col items-center gap-2 p-0 text-center">
        <div className="relative mb-4">
          <div
            className={cn(
              "flex size-24 items-center justify-center rounded-full bg-[#EFF4F8] text-5xl",
              emojiClassname
            )}
            aria-hidden="true"
          >
            {emoji}
          </div>

          {loading ? LOADING_SPINNER_RING : null}
        </div>

        <CardTitle className="text-center text-xl font-semibold">
          {title}
        </CardTitle>

        {subtitle ? (
          <CardDescription className="text-muted-foreground w-full text-center sm:w-2/3">
            {subtitle}
          </CardDescription>
        ) : null}
      </CardHeader>

      {children ? (
        <CardContent className="flex w-full flex-col items-center p-0">
          {children}
        </CardContent>
      ) : null}
    </UiCard>
  );
}
