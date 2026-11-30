"use client";

import { createContext, type ReactNode, useContext } from "react";

const TokenContext = createContext<string>("");

export function useToken(): string {
  return useContext(TokenContext);
}

export interface TokenContextProviderProps {
  token: string;
  children: ReactNode;
}

export function TokenContextProvider({
  token,
  children,
}: TokenContextProviderProps) {
  return <TokenContext value={token}>{children}</TokenContext>;
}
