"use client";

import { Button } from "@shipworthy/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@shipworthy/ui/components/dropdown-menu";
import { ChevronDown, Cloud } from "lucide-react";
import Link from "next/link";
import { memo, useMemo } from "react";

import { useCurrentAccountId } from "@/components/AccountIdContext";
import { useAccounts } from "@/hooks/useAccounts";

const EMPTY_ACCOUNTS_ITEM = (
  <DropdownMenuItem disabled>No accounts</DropdownMenuItem>
);

export const AccountSelect = memo(function AccountSelect() {
  const accountId = useCurrentAccountId();
  const { accounts, isLoading } = useAccounts();
  const currentAccount = useMemo(
    () => accounts.find((acc) => acc.id === accountId),
    [accounts, accountId]
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start font-medium"
        >
          <Cloud
            className="text-muted-foreground shrink-0"
            data-icon="inline-start"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate text-left">
            {isLoading ? "" : (currentAccount?.name ?? "")}
          </span>
          <ChevronDown
            className="text-muted-foreground shrink-0"
            data-icon="inline-end"
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuGroup>
          {accounts.length > 0
            ? accounts.map((account) => (
                <DropdownMenuItem key={account.id} asChild>
                  <Link href="/dashboard">
                    <span className="truncate">{account.name}</span>
                  </Link>
                </DropdownMenuItem>
              ))
            : EMPTY_ACCOUNTS_ITEM}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default AccountSelect;
