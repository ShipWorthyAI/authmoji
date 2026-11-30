import type { QueryFunctionContext } from "@tanstack/react-query";

export const fetchWithToken = async <T = unknown>({
  queryKey,
}: QueryFunctionContext<readonly [string, string?]>): Promise<T> => {
  const [url, token] = queryKey;

  const headers: HeadersInit = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, { headers });
  if (!response.ok) {
    const errorBody: unknown = await (
      response.json() as Promise<unknown>
    ).catch(() => null);
    const message =
      errorBody !== null &&
      typeof errorBody === "object" &&
      "message" in errorBody &&
      typeof errorBody.message === "string"
        ? errorBody.message
        : `Request failed with status ${response.status}`;

    throw new Error(message);
  }

  return (await response.json()) as T;
};
