"use client";

import { Button as UiButton } from "@shipworthy/ui/components/button";
import { cn } from "@shipworthy/ui/lib/utils";
import type { ComponentProps } from "react";

export type ButtonProps = ComponentProps<typeof UiButton>;

export function Button({ className, ...props }: ButtonProps) {
  return (
    <UiButton
      className={cn(
        "h-auto w-72 bg-indigo-500 p-4 text-xl font-semibold text-white hover:bg-indigo-600",
        className
      )}
      {...props}
    />
  );
}
