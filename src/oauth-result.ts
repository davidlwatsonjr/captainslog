// The query parameter is untrusted; display only known, fixed messages.
export function calendarConnectionError(search: string): string {
  const params = new URLSearchParams(search);
  if (params.get("oauth") !== "failed") return "";
  switch (params.get("oauthReason")) {
    case "missing_calendar_permissions":
      return "Select both Calendar permissions on Google’s consent screen, then reconnect. (missing_calendar_permissions)";
    case "excess_calendar_permissions":
      return "Google returned an older, broader Calendar grant. Remove Captain’s Log Calendar access in your Google account, then reconnect. (excess_calendar_permissions)";
    case "missing_refresh_token":
      return "Google did not grant offline Calendar access. Remove the existing Calendar connection in your Google account, then reconnect. (missing_refresh_token)";
    case "consent_denied":
      return "Calendar access was declined. Reconnect when you’re ready.";
    case "expired_or_used_state":
    case "invalid_state":
      return "This authorization request expired or was already used. Start a new connection.";
    case "ticket_completion_failed":
      return "Calendar connection completion failed. Sign in again and reconnect. (ticket_completion_failed)";
    case "token_exchange_failed":
      return "Google could not exchange the authorization code. Reconnect once; if it fails again, report token_exchange_failed.";
    case "missing_identity_token":
    case "identity_verification_failed":
    case "identity_mismatch":
      return "Google identity verification failed. Reconnect once; if it fails again, report the authorization issue.";
    case "ticket_store_failed":
      return "Calendar authorization could not be saved. Try again. (ticket_store_failed)";
    default:
      return "Calendar connection was not completed. Reconnect to continue.";
  }
}
