# ADR 0004: Read-only daily review using existing Calendar grants

Accepted for production testing on 2026-12-22. Supersedes the no-history-listing decision in ADR 0003. Google verification was pending at acceptance and was approved on 2026-12-29.

Use the existing authenticated API for `calendarList.list` with reader access and `events.list` with a bounded local-day interval, recurrence expansion, start-time ordering and pagination. Preserve writer-only calendars for logging. Send the read request parameters in a POST body to avoid exposing calendar IDs or dates in Cloud Run request URLs; the upstream request is GET only. Use minimal event fields and sanitized errors. OAuth scopes and credential storage remain unchanged.

Review is a dedicated route and entry detail uses a native dialog. Cache only in the mounted Review view (60 seconds, 14 recent calendar/day results), no persistent copies, adjacent prefetch or data logging. Use local civil-day boundaries (not fixed 24 hours), and render notes as safe formatting-only React nodes with an optional validated Google Calendar link.

The revised privacy disclosure is deployed with Review. The previous Google verification submission described a logging-only app; owner accepted the risk for production testing and will proactively reconcile the active verification case with revised justification/demo before public launch.
