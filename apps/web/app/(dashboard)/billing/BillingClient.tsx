"use client";

import { Badge } from "@shipworthy/ui/components/badge";
import { Button } from "@shipworthy/ui/components/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@shipworthy/ui/components/card";
import { Label } from "@shipworthy/ui/components/label";
import {
  RadioGroup,
  RadioGroupItem,
} from "@shipworthy/ui/components/radio-group";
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
import { ExternalLink, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, memo, useState } from "react";

import { AccountHeader } from "@/components/AccountHeader";
import { useAccount } from "@/hooks/useAccount";
import { useInvoices } from "@/hooks/useInvoices";
import { authClient } from "@/lib/auth-client";

export type BillingPlan = {
  id: string;
  name: string;
  price: string;
  features: string;
  limit: string;
  disabled?: boolean;
};

export interface BillingClientProps {
  accountId: string;
  priceId: string | null;
  stripeSubscriptionId: string | null;
  cancelAtPeriodEnd: boolean;
  hasStripeCustomer: boolean;
  prices: BillingPlan[];
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const dateFormatter = new Intl.DateTimeFormat();

function formatDate(timestamp: number): string {
  return Number.isFinite(timestamp) ? dateFormatter.format(timestamp) : "";
}

const PLAN_SKELETON = (
  <Card>
    <CardHeader>
      <Skeleton className="h-6 w-24" />
    </CardHeader>
    <CardContent className="flex flex-col gap-4">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </CardContent>
  </Card>
);

const INVOICES_SKELETON = (
  <div className="flex flex-col gap-3 p-6">
    <Skeleton className="h-8 w-full" />
    <Skeleton className="h-8 w-full" />
    <Skeleton className="h-8 w-full" />
  </div>
);

const INVOICES_TABLE_HEADER = (
  <TableHeader>
    <TableRow className="bg-muted/50 hover:bg-muted/50">
      <TableHead className="px-6">Date</TableHead>
      <TableHead className="px-6">Auths</TableHead>
      <TableHead className="px-6">Amount</TableHead>
      <TableHead className="px-6">Description</TableHead>
      <TableHead className="px-6 text-right">Invoice</TableHead>
    </TableRow>
  </TableHeader>
);

const EMPTY_INVOICES_STATE = (
  <div className="text-muted-foreground p-6 text-sm">
    Subscribe to a plan to see your billing history.
  </div>
);

export function BillingClient({
  accountId,
  priceId,
  stripeSubscriptionId,
  cancelAtPeriodEnd,
  hasStripeCustomer,
  prices,
}: BillingClientProps) {
  const { account, isLoading: isLoadingAccount } = useAccount();

  return (
    <>
      <AccountHeader title="Billing" />

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8">
        {isLoadingAccount && !account ? (
          PLAN_SKELETON
        ) : (
          <PlanSelection
            accountId={accountId}
            priceId={priceId}
            stripeSubscriptionId={stripeSubscriptionId}
            cancelAtPeriodEnd={cancelAtPeriodEnd}
            hasStripeCustomer={hasStripeCustomer}
            prices={prices}
          />
        )}

        <BillingHistory accountId={accountId} />
      </div>
    </>
  );
}

interface PlanSelectionProps {
  accountId: string;
  priceId: string | null;
  stripeSubscriptionId: string | null;
  cancelAtPeriodEnd: boolean;
  hasStripeCustomer: boolean;
  prices: BillingPlan[];
}

function PlanSelection({
  accountId,
  priceId,
  stripeSubscriptionId,
  cancelAtPeriodEnd,
  hasStripeCustomer,
  prices,
}: PlanSelectionProps) {
  const router = useRouter();
  const currentPriceId = priceId ?? "";
  const [isLoading, setIsLoading] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [selectedPriceId, setSelectedPriceId] =
    useState<string>(currentPriceId);

  const isCancelSubscription = Boolean(priceId) && selectedPriceId === "";
  const isBusy = isLoading || isOpeningPortal || isRestoring;
  const isDisabled = selectedPriceId === currentPriceId || isBusy;

  let buttonText = "Subscribe";
  if (isLoading) {
    buttonText = isCancelSubscription ? "Canceling..." : "Subscribing...";
  } else if (isCancelSubscription) {
    buttonText = "Cancel Subscription";
  } else if (priceId && selectedPriceId !== currentPriceId) {
    buttonText = "Switch Plan";
  }

  const handleCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (selectedPriceId === currentPriceId || isBusy) {
      return;
    }

    setIsLoading(true);

    try {
      if (isCancelSubscription) {
        const { data, error } = await authClient.subscription.cancel({
          referenceId: accountId,
          subscriptionId: stripeSubscriptionId ?? undefined,
          returnUrl: "/billing",
          disableRedirect: true,
        });

        if (error) {
          toast.error(error.message || "Unable to cancel subscription.");
          setIsLoading(false);
          return;
        }

        if (data?.url) {
          window.location.assign(data.url);
          return;
        }

        toast.error("Unable to start cancellation flow.");
        setIsLoading(false);
        return;
      }

      if (selectedPriceId === "") {
        setIsLoading(false);
        return;
      }

      const { data, error } = await authClient.subscription.upgrade({
        plan: selectedPriceId,
        referenceId: accountId,
        subscriptionId: stripeSubscriptionId ?? undefined,
        successUrl: "/billing",
        cancelUrl: "/billing",
        returnUrl: "/billing",
        disableRedirect: true,
      });

      if (error) {
        toast.error(error.message || "Unable to start checkout session.");
        setIsLoading(false);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
        return;
      }

      toast.error("Unable to start checkout session.");
      setIsLoading(false);
    } catch {
      toast.error("Something went wrong starting checkout. Please try again.");
      setIsLoading(false);
    }
  };

  const handleOpenBillingPortal = async () => {
    if (isBusy) return;
    setIsOpeningPortal(true);

    try {
      const { data, error } = await authClient.subscription.billingPortal({
        referenceId: accountId,
        returnUrl: "/billing",
        disableRedirect: true,
      });

      if (error) {
        toast.error(error.message || "Unable to open billing portal.");
        setIsOpeningPortal(false);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
        return;
      }

      toast.error("Unable to open billing portal.");
      setIsOpeningPortal(false);
    } catch {
      toast.error("Something went wrong opening the billing portal.");
      setIsOpeningPortal(false);
    }
  };

  const handleRestoreSubscription = async () => {
    if (isBusy) return;
    setIsRestoring(true);

    try {
      const { error } = await authClient.subscription.restore({
        referenceId: accountId,
        subscriptionId: stripeSubscriptionId ?? undefined,
      });

      if (error) {
        toast.error(error.message || "Unable to restore subscription.");
        setIsRestoring(false);
        return;
      }

      toast.success("Subscription restored.");
      router.refresh();
      setIsRestoring(false);
    } catch {
      toast.error("Something went wrong restoring your subscription.");
      setIsRestoring(false);
    }
  };

  return (
    <section aria-labelledby="plan-heading">
      <form onSubmit={(event) => void handleCheckout(event)}>
        <Card className="overflow-hidden pb-0">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle id="plan-heading" className="text-lg">
              Plan
            </CardTitle>

            {hasStripeCustomer ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() => void handleOpenBillingPortal()}
              >
                {isOpeningPortal ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Manage Billing
              </Button>
            ) : null}
          </CardHeader>

          <CardContent>
            <RadioGroup
              value={selectedPriceId}
              onValueChange={setSelectedPriceId}
              aria-labelledby="plan-heading"
              className="flex flex-col gap-4"
            >
              {prices.map((plan) => {
                const inputId = `plan-${plan.id || "basic"}`;
                const isSelected = selectedPriceId === plan.id;
                const isCurrentPlan = currentPriceId === plan.id;

                return (
                  <Label
                    key={plan.id || "basic"}
                    htmlFor={inputId}
                    className={cn(
                      "border-border bg-card relative flex w-full cursor-pointer items-center gap-4 rounded-lg border px-5 py-4 leading-normal font-normal shadow-xs transition-colors",
                      !plan.disabled && "hover:border-muted-foreground/50",
                      isSelected &&
                        "border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500 dark:bg-indigo-950/20",
                      plan.disabled && "cursor-not-allowed opacity-60"
                    )}
                  >
                    <RadioGroupItem
                      id={inputId}
                      value={plan.id}
                      disabled={plan.disabled}
                      className="shrink-0"
                    />

                    <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-2 md:flex-nowrap">
                      <div className="flex min-w-40 flex-1 items-center gap-2 text-sm font-medium">
                        <span className="text-foreground">{plan.name}</span>
                        {isCurrentPlan ? (
                          <Badge
                            variant="secondary"
                            className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          >
                            Current Plan
                          </Badge>
                        ) : null}
                        {isCurrentPlan && cancelAtPeriodEnd ? (
                          <Badge variant="destructive">
                            Cancels at period end
                          </Badge>
                        ) : null}
                        {plan.disabled ? (
                          <Badge variant="secondary">Coming Soon</Badge>
                        ) : null}
                      </div>

                      {plan.price ? (
                        <div className="flex items-center gap-1.5 text-sm whitespace-nowrap md:min-w-36 md:justify-center">
                          <span className="text-foreground font-medium">
                            {plan.price}
                          </span>
                          {plan.limit ? (
                            <span className="text-muted-foreground">
                              / {plan.limit}
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {plan.features ? (
                        <div
                          className={cn(
                            "text-sm md:text-right",
                            plan.price ? "flex-1" : "flex-[2]",
                            isSelected
                              ? "text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {plan.features}
                        </div>
                      ) : null}
                    </div>
                  </Label>
                );
              })}
            </RadioGroup>
          </CardContent>

          <CardFooter className="bg-muted/40 justify-end gap-2 border-t py-4">
            {cancelAtPeriodEnd && stripeSubscriptionId ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => void handleRestoreSubscription()}
              >
                {isRestoring ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                Restore Subscription
              </Button>
            ) : null}

            <Button
              type="submit"
              variant={isCancelSubscription ? "destructive" : "default"}
              disabled={isDisabled}
            >
              {isLoading ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {buttonText}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </section>
  );
}

interface BillingHistoryProps {
  accountId: string;
}

const BillingHistory = memo(function BillingHistory({
  accountId,
}: BillingHistoryProps) {
  const { invoices, isLoading } = useInvoices(accountId);

  return (
    <section aria-labelledby="billing-history-heading">
      <Card className="overflow-hidden pb-0">
        <CardHeader className="border-b">
          <CardTitle id="billing-history-heading" className="text-lg">
            Billing history
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            INVOICES_SKELETON
          ) : invoices.length > 0 ? (
            <Table>
              {INVOICES_TABLE_HEADER}
              <TableBody>
                {invoices.map((invoice, index) => (
                  <TableRow key={invoice.id || `invoice-${index}`}>
                    <TableCell className="px-6 font-medium">
                      {formatDate(invoice.periodEnd)}
                    </TableCell>
                    <TableCell className="px-6 tabular-nums">
                      {invoice.quantity ?? "—"}
                    </TableCell>
                    <TableCell className="px-6 tabular-nums">
                      {currencyFormatter.format(invoice.amountDue / 100)}
                    </TableCell>
                    <TableCell className="text-muted-foreground px-6">
                      {invoice.description ?? "—"}
                    </TableCell>
                    <TableCell className="px-6 text-right">
                      {invoice.hostedInvoiceUrl ? (
                        <a
                          className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          href={invoice.hostedInvoiceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View invoice
                          <ExternalLink
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </a>
                      ) : (
                        <Badge variant="secondary">
                          {invoice.status ?? "Pending"}
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            EMPTY_INVOICES_STATE
          )}
        </CardContent>
      </Card>
    </section>
  );
});
