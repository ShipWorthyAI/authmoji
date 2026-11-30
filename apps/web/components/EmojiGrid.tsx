"use client";

import { extractEmojisFromText } from "@authmoji/better-auth/client";
import { cn } from "@shipworthy/ui/lib/utils";
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";

export interface EmojiGridProps {
  choices: readonly string[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  maxLength?: number;
  disabled?: boolean;
  autoFocus?: boolean;
}

export function EmojiGrid({
  choices,
  selected,
  onChange,
  maxLength,
  disabled = false,
  autoFocus = false,
}: EmojiGridProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  const selectedIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < selected.length; i += 1) {
      const emoji = selected[i];
      if (emoji !== undefined) {
        map.set(emoji, i);
      }
    }
    return map;
  }, [selected]);

  const handleTileClick = useCallback(
    (emoji: string) => {
      if (disabled) {
        return;
      }

      const currentIndex = selected.indexOf(emoji);
      if (currentIndex !== -1) {
        if (currentIndex === selected.length - 1) {
          onChange(selected.slice(0, -1));
        } else {
          onChange(selected.filter((item) => item !== emoji));
        }
        return;
      }

      if (maxLength !== undefined && selected.length >= maxLength) {
        return;
      }

      onChange([...selected, emoji]);
      inputRef.current?.focus();
    },
    [disabled, maxLength, onChange, selected]
  );

  const handleOtpInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.currentTarget.value;
      if (!value) {
        return;
      }

      const matched = extractEmojisFromText(value, choices);
      if (matched.length === 0) {
        return;
      }

      const unique = Array.from(new Set(matched));
      onChange(maxLength !== undefined ? unique.slice(0, maxLength) : unique);
      event.currentTarget.value = "";
    },
    [choices, maxLength, onChange]
  );

  return (
    <div className="flex flex-col items-center">
      <div className="grid w-72 grid-cols-4 gap-3">
        {choices.map((emoji, index) => {
          const selectedIndex = selectedIndexMap.get(emoji);
          const isSelected = selectedIndex !== undefined;

          return (
            <button
              key={`${emoji}-${index}`}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              aria-label={
                isSelected
                  ? `${emoji}, selected position ${selectedIndex + 1}`
                  : `Select ${emoji}`
              }
              className={cn(
                "bg-card relative flex size-16 cursor-pointer items-center justify-center overflow-hidden rounded-xl border text-4xl transition-shadow focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                isSelected && "border-indigo-500 ring-2 ring-indigo-400"
              )}
              onClick={() => handleTileClick(emoji)}
            >
              <span aria-hidden="true">{emoji}</span>

              {isSelected ? (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded bg-indigo-500 pr-1 pb-1 text-sm font-bold text-white"
                >
                  {selectedIndex + 1}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <input
        ref={inputRef}
        type="text"
        autoComplete="one-time-code"
        aria-label="Emoji verification code"
        defaultValue=""
        className="sr-only"
        onChange={handleOtpInputChange}
      />
    </div>
  );
}
