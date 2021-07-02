import { createContext, useContext } from 'react';

const TokenContext = createContext('');

export function useToken() {
  return useContext(TokenContext);
}

export function TokenContextProvider({ token, children }) {
  return <TokenContext.Provider value={token}>{children}</TokenContext.Provider>;
}
