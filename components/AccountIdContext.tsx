import { createContext, useContext } from 'react';

const AccountIdContext = createContext('');

export function useCurrentAccountId() {
  return useContext(AccountIdContext);
}

export function AccountIdContextProvider({ accountId, children }) {
  return <AccountIdContext.Provider value={accountId}>{children}</AccountIdContext.Provider>;
}
