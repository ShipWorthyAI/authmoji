"use client";

import { createContext, type ReactNode, useContext } from "react";

const AccountIdContext = createContext<string>("");

export function useCurrentAccountId(): string {
  return useContext(AccountIdContext);
}

export interface AccountIdContextProviderProps {
  accountId: string;
  children: ReactNode;
}

export function AccountIdContextProvider({
  accountId,
  children,
}: AccountIdContextProviderProps) {
  return <AccountIdContext value={accountId}>{children}</AccountIdContext>;
}
