// Keep deep links intact while removing transient auth and OAuth parameters.
export function cleanAuthPath(href: string) {
  const url = new URL(href);
  for (const key of [
    "apiKey",
    "oobCode",
    "mode",
    "lang",
    "continueUrl",
    "oauth",
    "oauthReason",
    "ticket",
  ])
    url.searchParams.delete(key);
  return (
    (["/", "/log", "/review", "/settings", "/privacy"].includes(url.pathname)
      ? url.pathname
      : "/") + url.search
  );
}
