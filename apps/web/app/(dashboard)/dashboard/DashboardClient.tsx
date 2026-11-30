"use client";

import { Badge } from "@shipworthy/ui/components/badge";
import { Button } from "@shipworthy/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@shipworthy/ui/components/card";
import { Skeleton } from "@shipworthy/ui/components/skeleton";
import { toast } from "@shipworthy/ui/components/sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@shipworthy/ui/components/table";
import { cn } from "@shipworthy/ui/lib/utils";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  MinusCircle,
} from "lucide-react";
import {
  type ClipboardEvent,
  memo,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { AccountHeader } from "@/components/AccountHeader";
import { DashboardFilter } from "@/components/DashboardFilter";
import { useAccount } from "@/hooks/useAccount";
import { useSequences } from "@/hooks/useSequences";
import { useUser } from "@/hooks/useUser";
import type { SequenceListItem } from "@/types/sequences";

type BarColor = "indigo" | "amber" | "red";

const BAR_COLOR_CLASSES: Record<BarColor, string> = {
  indigo: "bg-indigo-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
};

const dateFormatter = new Intl.DateTimeFormat();

function formatDate(value: Date | number): string {
  const timestamp = value instanceof Date ? value.getTime() : value;
  return Number.isFinite(timestamp) ? dateFormatter.format(timestamp) : "";
}

type SequenceStatus = SequenceListItem["status"];

const STATUS_META: Record<
  SequenceStatus,
  {
    label: string;
    badgeClassName: string;
    iconClassName: string;
    icon: typeof CheckCircle2;
  }
> = {
  COMPLETED: {
    label: "Completed",
    badgeClassName:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    iconClassName: "text-emerald-600 dark:text-emerald-400",
    icon: CheckCircle2,
  },
  FAILED: {
    label: "Failed",
    badgeClassName:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300",
    iconClassName: "text-red-600 dark:text-red-400",
    icon: AlertCircle,
  },
  PENDING: {
    label: "Pending",
    badgeClassName:
      "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    iconClassName: "text-amber-600 dark:text-amber-400",
    icon: MinusCircle,
  },
};

const INCOMPLETE_LEGEND = (
  <div className="text-muted-foreground flex items-center gap-3 text-xs">
    <span className="flex items-center gap-1.5">
      <span
        className={cn(
          "inline-block size-2.5 rounded-full",
          BAR_COLOR_CLASSES.amber
        )}
        aria-hidden="true"
      />
      Pending
    </span>
    <span className="flex items-center gap-1.5">
      <span
        className={cn(
          "inline-block size-2.5 rounded-full",
          BAR_COLOR_CLASSES.red
        )}
        aria-hidden="true"
      />
      Failed
    </span>
  </div>
);

const DOCS_FOOTER = (
  <p className="text-muted-foreground text-sm">
    For more information, please see our{" "}
    <a
      className="text-foreground font-medium underline underline-offset-4"
      href="https://docs.authmoji.com"
      target="_blank"
      rel="noreferrer"
    >
      documentation
    </a>
    .
  </p>
);

const RECENT_AUTHS_SKELETON = (
  <div className="flex flex-col gap-3 p-6">
    <Skeleton className="h-8 w-full" />
    <Skeleton className="h-8 w-full" />
    <Skeleton className="h-8 w-full" />
  </div>
);

const AUTHS_TABLE_HEADER = (
  <TableHeader>
    <TableRow className="bg-muted/50 hover:bg-muted/50">
      <TableHead className="px-6">Phone Number</TableHead>
      <TableHead className="px-6">Date</TableHead>
      <TableHead className="px-6">Attempts</TableHead>
      <TableHead className="px-6">Status</TableHead>
    </TableRow>
  </TableHeader>
);

const EMPTY_AUTHS_STATE = (
  <div className="text-muted-foreground p-6 text-sm">
    No auths yet! Learn how to get started{" "}
    <a
      className="text-foreground font-medium underline underline-offset-4"
      href="https://docs.authmoji.com"
      target="_blank"
      rel="noreferrer"
    >
      here
    </a>
    .
  </div>
);

function handleSelectSnippet(event: MouseEvent<HTMLPreElement>) {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(event.currentTarget);
  selection.removeAllRanges();
  selection.addRange(range);
}

type DayBucket = {
  key: string;
  dayOfMonth: number;
  label: string;
  total: number;
  failed: number;
  pending: number;
};

function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export interface DashboardClientProps {
  accountId: string;
  token: string;
  secret: string;
}

export function DashboardClient({
  accountId,
  token,
  secret,
}: DashboardClientProps) {
  const { user } = useUser();
  const { account, isLoading: isLoadingAccount } = useAccount();
  const { emojiSequences, isLoading: isLoadingSequences } = useSequences(
    accountId,
    token
  );
  const [currentFilterDays, setCurrentFilterDays] = useState(7);
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const { buckets, totalSequences, totalIncomplete } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (currentFilterDays - 1));
    const startTime = startDate.getTime();

    const dayBuckets: DayBucket[] = [];
    const bucketByKey = new Map<string, DayBucket>();

    for (let offset = 0; offset < currentFilterDays; offset += 1) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + offset);
      const key = toLocalDateKey(date);
      const bucket: DayBucket = {
        key,
        dayOfMonth: date.getDate(),
        label: formatDate(date),
        total: 0,
        failed: 0,
        pending: 0,
      };
      dayBuckets.push(bucket);
      bucketByKey.set(key, bucket);
    }

    let totalCount = 0;
    let failedCount = 0;
    let pendingCount = 0;

    for (const sequence of emojiSequences) {
      const timestamp = Date.parse(sequence.updatedAt);
      if (timestamp < startTime) {
        continue;
      }

      const bucket = bucketByKey.get(toLocalDateKey(new Date(timestamp)));
      if (!bucket) {
        continue;
      }

      bucket.total += 1;
      totalCount += 1;

      if (sequence.status === "FAILED") {
        bucket.failed += 1;
        failedCount += 1;
      } else if (sequence.status === "PENDING") {
        bucket.pending += 1;
        pendingCount += 1;
      }
    }

    return {
      buckets: dayBuckets,
      totalSequences: totalCount,
      totalIncomplete: failedCount + pendingCount,
    };
  }, [emojiSequences, currentFilterDays]);

  const recentSequences = useMemo(() => {
    const withTimestamp = emojiSequences.map((sequence) => ({
      sequence,
      timestamp: Date.parse(sequence.updatedAt),
    }));

    return withTimestamp
      .toSorted((a, b) => b.timestamp - a.timestamp)
      .slice(0, 10)
      .map(({ sequence, timestamp }) => ({
        sequence,
        formattedDate: formatDate(timestamp),
      }));
  }, [emojiSequences]);

  const userTel = user?.tel ?? "+15555555555";
  const maskedCurlCommand = `curl -X POST https://app.authmoji.com/api/sequences \\\n  -H 'Authorization: **********' \\\n  -H 'Content-Type: application/json' \\\n  -d '{ "tel": "${userTel}" }'`;
  const realCurlCommand = `curl -X POST https://app.authmoji.com/api/sequences \\\n  -H 'Authorization: ${secret}' \\\n  -H 'Content-Type: application/json' \\\n  -d '{ "tel": "${userTel}" }'`;

  const copyCurlCommand = async () => {
    try {
      await navigator.clipboard.writeText(realCurlCommand);
      setCopied(true);
      toast.success("Copied curl command with your secret key.");
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      toast.error("Failed to copy command to clipboard.");
    }
  };

  const handleCopySnippet = (event: ClipboardEvent<HTMLPreElement>) => {
    event.preventDefault();
    void copyCurlCommand();
  };

  const isInitialLoading = isLoadingSequences || (isLoadingAccount && !account);

  return (
    <>
      <AccountHeader title="Dashboard">
        <DashboardFilter
          value={currentFilterDays}
          onChange={setCurrentFilterDays}
        />
      </AccountHeader>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8">
        {!isInitialLoading && emojiSequences.length === 0 ? (
          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2 text-lg">
                <AlertTriangle
                  className="size-5 shrink-0 text-amber-500"
                  aria-hidden="true"
                />
                Waiting for data...
              </CardTitle>
              <CardDescription>
                Get started by sending an Authmoji sequence to yourself:
              </CardDescription>
              <CardAction>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void copyCurlCommand();
                  }}
                >
                  {copied ? (
                    <>
                      <Check
                        className="size-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" aria-hidden="true" />
                      Copy command
                    </>
                  )}
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <pre
                className="bg-muted text-foreground overflow-x-auto rounded-lg border p-4 font-mono text-sm select-all"
                onClick={handleSelectSnippet}
                onCopy={handleCopySnippet}
              >
                {maskedCurlCommand}
              </pre>
              {DOCS_FOOTER}
            </CardContent>
          </Card>
        ) : null}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <BarGraphCard
            title="Auths"
            total={totalSequences}
            buckets={buckets}
            isLoading={isInitialLoading}
          >
            {buckets.map((bucket) => {
              const totalPercent =
                totalSequences > 0 ? (bucket.total / totalSequences) * 100 : 0;

              return (
                <GraphBar
                  key={bucket.key}
                  heightPercent={totalPercent}
                  primaryColor="indigo"
                  tooltip={`${bucket.label}: ${bucket.total} auth${bucket.total === 1 ? "" : "s"}`}
                />
              );
            })}
          </BarGraphCard>

          <BarGraphCard
            title="Incomplete"
            total={totalIncomplete}
            buckets={buckets}
            isLoading={isInitialLoading}
            legend={INCOMPLETE_LEGEND}
          >
            {buckets.map((bucket) => {
              const dayIncomplete = bucket.pending + bucket.failed;
              const heightPercent =
                totalIncomplete > 0
                  ? (dayIncomplete / totalIncomplete) * 100
                  : 0;
              const failedShare =
                dayIncomplete > 0 ? (bucket.failed / dayIncomplete) * 100 : 0;

              return (
                <GraphBar
                  key={bucket.key}
                  heightPercent={heightPercent}
                  primaryColor="amber"
                  secondaryColor="red"
                  secondarySharePercent={failedShare}
                  tooltip={`${bucket.label}: ${bucket.pending} pending, ${bucket.failed} failed`}
                />
              );
            })}
          </BarGraphCard>
        </div>

        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-lg">Recent Auths</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isInitialLoading ? (
              RECENT_AUTHS_SKELETON
            ) : recentSequences.length > 0 ? (
              <Table>
                {AUTHS_TABLE_HEADER}
                <TableBody>
                  {recentSequences.map(({ sequence, formattedDate }) => {
                    const meta = STATUS_META[sequence.status];
                    const StatusIcon = meta.icon;

                    return (
                      <TableRow key={sequence.id}>
                        <TableCell className="px-6 font-medium">
                          {sequence.tel}
                        </TableCell>
                        <TableCell className="text-muted-foreground px-6">
                          {formattedDate}
                        </TableCell>
                        <TableCell className="px-6">
                          {sequence.attempts}
                        </TableCell>
                        <TableCell className="px-6">
                          <Badge
                            variant="outline"
                            className={meta.badgeClassName}
                          >
                            <StatusIcon
                              className={cn("size-3.5", meta.iconClassName)}
                              aria-hidden="true"
                            />
                            {meta.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              EMPTY_AUTHS_STATE
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

interface GraphBarProps {
  heightPercent: number;
  primaryColor: BarColor;
  secondaryColor?: BarColor;
  secondarySharePercent?: number;
  tooltip: string;
}

const GraphBar = memo(function GraphBar({
  heightPercent,
  primaryColor,
  secondaryColor,
  secondarySharePercent = 0,
  tooltip,
}: GraphBarProps) {
  const clampedHeight = Math.max(0, Math.min(100, heightPercent));
  const clampedSecondary = Math.max(0, Math.min(100, secondarySharePercent));
  const showStacked = Boolean(secondaryColor) && clampedHeight > 0;

  return (
    <div
      className="flex h-full flex-1 items-end justify-center px-0.5"
      title={tooltip}
    >
      <div
        className={cn(
          "flex w-full max-w-5 flex-col overflow-hidden rounded-t transition-all",
          !showStacked && clampedHeight > 0 && BAR_COLOR_CLASSES[primaryColor]
        )}
        style={{ height: `${clampedHeight}%` }}
      >
        {showStacked && secondaryColor ? (
          <>
            {clampedSecondary > 0 ? (
              <div
                className={cn("w-full", BAR_COLOR_CLASSES[secondaryColor])}
                style={{ height: `${clampedSecondary}%` }}
              />
            ) : null}
            {clampedSecondary < 100 ? (
              <div
                className={cn("w-full flex-1", BAR_COLOR_CLASSES[primaryColor])}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
});

interface BarGraphCardProps {
  title: string;
  total: number;
  buckets: DayBucket[];
  isLoading: boolean;
  legend?: ReactNode;
  children: ReactNode;
}

const BarGraphCard = memo(function BarGraphCard({
  title,
  total,
  buckets,
  isLoading,
  legend,
  children,
}: BarGraphCardProps) {
  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-lg">{title}</CardTitle>
          {legend}
        </div>
        <CardAction>
          {isLoading ? (
            <Skeleton className="h-9 w-16" />
          ) : (
            <div className="text-foreground text-4xl leading-none font-extrabold tabular-nums">
              {total}
            </div>
          )}
        </CardAction>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <Skeleton className="h-44 w-full" />
        ) : (
          <div className="flex h-48 flex-col gap-2 pt-2">
            <div className="border-border flex flex-1 items-end justify-around border-b pb-3">
              {children}
            </div>
            <div className="text-muted-foreground flex justify-around text-xs tabular-nums">
              {buckets.map((bucket) => (
                <div key={bucket.key} className="flex-1 text-center">
                  {bucket.dayOfMonth}
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});
