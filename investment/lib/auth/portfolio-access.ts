export function canAccessPortfolio(
  user: { emailVerified: boolean } | null | undefined,
  environment = process.env.NODE_ENV,
) {
  return Boolean(user && (environment !== "production" || user.emailVerified));
}
