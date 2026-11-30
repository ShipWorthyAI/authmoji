"use client";

import { Badge } from "@shipworthy/ui/components/badge";
import { Card, CardContent } from "@shipworthy/ui/components/card";
import { Skeleton } from "@shipworthy/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@shipworthy/ui/components/table";
import { cn } from "@shipworthy/ui/lib/utils";
import { AlertCircle, CheckCircle2, MinusCircle } from "lucide-react";
import { useMemo, useState } from "react";

import { AccountHeader } from "@/components/AccountHeader";
import { DashboardFilter } from "@/components/DashboardFilter";
import { useAccount } from "@/hooks/useAccount";
import { useSequences } from "@/hooks/useSequences";
import type { SequenceListItem } from "@/types/sequences";

const dateFormatter = new Intl.DateTimeFormat();

function formatDate(timestamp: number): string {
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

const AUTHS_SKELETON = (
  <div className="flex flex-col gap-3 p-6">
    <Skeleton className="h-8 w-full" />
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

export interface AuthsClientProps {
  accountId: string;
  token: string;
}

export function AuthsClient({ accountId, token }: AuthsClientProps) {
  const { account, isLoading: isLoadingAccount } = useAccount();
  const { emojiSequences, isLoading: isLoadingSequences } = useSequences(
    accountId,
    token
  );
  const [currentFilterDays, setCurrentFilterDays] = useState(7);

  const filteredSequences = useMemo(() => {
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - (currentFilterDays - 1));
    const cutoffTime = cutoff.getTime();

    const matching: Array<{ sequence: SequenceListItem; timestamp: number }> =
      [];

    for (const sequence of emojiSequences) {
      const timestamp = Date.parse(sequence.updatedAt);
      if (timestamp >= cutoffTime) {
        matching.push({ sequence, timestamp });
      }
    }

    matching.sort((a, b) => b.timestamp - a.timestamp);

    return matching.map(({ sequence, timestamp }) => ({
      sequence,
      formattedDate: formatDate(timestamp),
    }));
  }, [emojiSequences, currentFilterDays]);

  const isInitialLoading = isLoadingSequences || (isLoadingAccount && !account);

  return (
    <>
      <AccountHeader title="Auths">
        <DashboardFilter
          value={currentFilterDays}
          onChange={setCurrentFilterDays}
        />
      </AccountHeader>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 md:px-8">
        <Card className="overflow-hidden py-0">
          <CardContent className="p-0">
            {isInitialLoading ? (
              AUTHS_SKELETON
            ) : filteredSequences.length > 0 ? (
              <Table>
                {AUTHS_TABLE_HEADER}
                <TableBody>
                  {filteredSequences.map(({ sequence, formattedDate }) => {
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
            ) : emojiSequences.length > 0 ? (
              <div className="text-muted-foreground p-6 text-sm">
                No auths recorded in the last {currentFilterDays} days.
              </div>
            ) : (
              EMPTY_AUTHS_STATE
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
