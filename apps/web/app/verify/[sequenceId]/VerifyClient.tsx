"use client";

import { cn } from "@shipworthy/ui/lib/utils";
import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useGetSequence, useVerifySequence } from "@/hooks/sequences";
import { emojis as allEmojis, generateEmojis } from "@/lib/emojis";
import type { GetSequenceResponse } from "@/types/sequences";

const INITIAL_LOADING_EMOJIS = allEmojis.slice(0, 8);

function PageContainer({
  children,
  loading,
}: {
  children: ReactNode;
  loading?: boolean;
}) {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center p-4 font-sans antialiased select-none">
      <Card
        emoji="🔑"
        title="Check your mobile phone"
        subtitle="Tap the emojis in the order they were texted to you."
        loading={loading}
      >
        {children}
      </Card>
    </main>
  );
}

const EXPIRED_SEQUENCE_VIEW = (
  <PageContainer>
    <div className="mt-8 flex h-48 w-72 flex-col items-center justify-center gap-2 rounded-xl border bg-red-50 p-5 text-center">
      <div className="text-5xl" aria-hidden="true">
        ⌛
      </div>
      <div className="text-sm">
        <p>Authmoji sequence has expired.</p>
        <p>Request a new sequence.</p>
      </div>
    </div>
  </PageContainer>
);

const TOO_MANY_ATTEMPTS_VIEW = (
  <PageContainer>
    <div className="mt-8 flex h-48 w-72 flex-col items-center justify-center gap-2 rounded-xl border bg-red-50 p-5 text-center">
      <div className="text-5xl" aria-hidden="true">
        🚫
      </div>
      <div className="text-sm">
        <p>Too many attempts.</p>
        <p>Request a new sequence.</p>
      </div>
    </div>
  </PageContainer>
);

const LOADING_SUBMIT_BUTTON = (
  <Button type="button" className="mt-6" disabled>
    Submit
  </Button>
);

function extractMatchedEmojis(
  value: string,
  sortedValidEmojis: readonly string[]
): string[] {
  const matched: string[] = [];
  let index = 0;

  while (index < value.length) {
    const found = sortedValidEmojis.find((emoji) =>
      value.startsWith(emoji, index)
    );
    if (found) {
      matched.push(found);
      index += found.length;
    } else {
      index += 1;
    }
  }

  return matched;
}

export function VerifyClient({ sequenceId }: { sequenceId: string }) {
  const {
    data: emojiSequence,
    isLoading,
    isFetched,
  } = useGetSequence({ sequence_id: sequenceId });

  if (isLoading || !isFetched) {
    return <VerifyLoading />;
  }

  if (!emojiSequence || emojiSequence.status === "COMPLETED") {
    return EXPIRED_SEQUENCE_VIEW;
  }

  if (
    emojiSequence.attempts_remaining <= 0 ||
    emojiSequence.status === "FAILED"
  ) {
    return TOO_MANY_ATTEMPTS_VIEW;
  }

  return <VerifyGrid emojiSequence={emojiSequence} />;
}

function VerifyGrid({ emojiSequence }: { emojiSequence: GetSequenceResponse }) {
  const router = useRouter();
  const [selectedEmojis, setSelectedEmojis] = useState<string[]>([]);
  const verifySequence = useVerifySequence();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    inputRef.current?.focus();

    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const emojis = useMemo(
    () => emojiSequence.sequence.split(",").filter(Boolean),
    [emojiSequence.sequence]
  );

  const sortedEmojis = useMemo(
    () => emojis.toSorted((a, b) => b.length - a.length),
    [emojis]
  );

  const selectedIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < selectedEmojis.length; i += 1) {
      map.set(selectedEmojis[i], i);
    }
    return map;
  }, [selectedEmojis]);

  const isDisabled =
    emojiSequence.attempts_remaining <= 0 ||
    verifySequence.isPending ||
    verifySequence.isSuccess ||
    selectedEmojis.length === 0;

  const handleTileClick = useCallback(
    (emoji: string, event: MouseEvent<HTMLButtonElement>) => {
      setSelectedEmojis((prev) => {
        const currentIndex = prev.indexOf(emoji);
        if (currentIndex !== -1) {
          // Only unselect if it's the last selected emoji
          return currentIndex === prev.length - 1 ? prev.slice(0, -1) : prev;
        }
        return [...prev, emoji];
      });

      inputRef.current?.focus();

      const elem = event.currentTarget;
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }

      // On mobile, keep tapped tiles scrolled into view
      scrollTimeoutRef.current = setTimeout(() => {
        if (elem && "scrollIntoView" in elem) {
          elem.scrollIntoView({
            block: "start",
            inline: "nearest",
            behavior: "smooth",
          });
        }
      }, 600);
    },
    []
  );

  const handleOtpInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.currentTarget.value;
      if (!value) {
        return;
      }

      const matched = extractMatchedEmojis(value, sortedEmojis);
      if (matched.length === 0) {
        return;
      }

      setSelectedEmojis((prev) => {
        if (value === prev.join("")) {
          return prev;
        }
        return Array.from(new Set([...prev, ...matched]));
      });
    },
    [sortedEmojis]
  );

  const handleSubmit = () => {
    if (isDisabled) {
      return;
    }

    verifySequence.mutate(
      {
        sequence_id: emojiSequence.sequence_id,
        emojis: selectedEmojis.join(","),
      },
      {
        onSuccess: ({ callback_url }) => {
          if (callback_url) {
            window.location.assign(callback_url);
          } else {
            router.replace("/");
          }
        },
      }
    );
  };

  return (
    <PageContainer>
      <div className="mt-8 grid w-72 grid-cols-4 gap-4">
        {emojis.map((emoji, index) => {
          const selectedIndex = selectedIndexMap.get(emoji);
          const isSelected = selectedIndex !== undefined;

          return (
            <button
              key={`${emoji}-${index}`}
              type="button"
              aria-pressed={isSelected}
              aria-label={
                isSelected
                  ? `${emoji}, selected position ${selectedIndex + 1}`
                  : `Select ${emoji}`
              }
              className={cn(
                "relative flex size-16 cursor-pointer items-center justify-center overflow-hidden rounded-xl border text-4xl transition-shadow focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none",
                isSelected && "border-indigo-500 ring-2 ring-indigo-400"
              )}
              onClick={(event) => handleTileClick(emoji, event)}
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

      {emojiSequence.attempts_remaining > 0 && verifySequence.error ? (
        <p role="alert" className="text-destructive mt-6 text-center text-sm">
          {verifySequence.error.message}
        </p>
      ) : null}

      <Button
        type="button"
        className="mt-6"
        disabled={isDisabled}
        onClick={handleSubmit}
      >
        {verifySequence.isPending ? "Submitting..." : "Submit"}
      </Button>
    </PageContainer>
  );
}

function VerifyLoading() {
  const [emojis, setEmojis] = useState<string[]>(INITIAL_LOADING_EMOJIS);

  useEffect(() => {
    const interval = setInterval(() => {
      setEmojis(generateEmojis());
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  return (
    <PageContainer loading>
      <div className="mt-8 grid w-72 grid-cols-4 gap-4" aria-hidden="true">
        {emojis.map((emoji, index) => (
          <div
            key={`${emoji}-${index}`}
            className="relative flex size-16 cursor-not-allowed items-center justify-center overflow-hidden rounded-xl border text-4xl"
          >
            <span className="animate-pulse opacity-10">{emoji}</span>
          </div>
        ))}
      </div>

      {LOADING_SUBMIT_BUTTON}
    </PageContainer>
  );
}
