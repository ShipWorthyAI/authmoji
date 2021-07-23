import { QueryFunctionContext } from 'react-query';

export const fetchWithToken = ({ queryKey }: QueryFunctionContext<[string, string]>) => {
  const [url, token] = queryKey;

  return fetch(url, {
    headers: {
      authorization: `Bearer ${token}`,
    },
  }).then(r => r.json());
};
