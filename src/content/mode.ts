// A production build defaults to public records only. Opt in explicitly for local review.
export const preview = process.env.NODE_ENV === "development" ||
  (process.env.VERCEL_ENV !== "production" && process.env.PORTFOLIO_PREVIEW === "1");
