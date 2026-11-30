export const getAppUrl = (): string => {
  const url =
    process.env.HOST && process.env.HOST !== ""
      ? process.env.HOST
      : process.env.VERCEL_URL && process.env.VERCEL_URL !== ""
        ? process.env.VERCEL_URL
        : "http://localhost:3000";

  return url.includes("http") ? url : `https://${url}`;
};
