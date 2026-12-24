# v1 specification

## Problem statement
People want to record moments as they happen without opening and navigating a full calendar interface or maintaining another event store.

## Solution
Captain's Log provides a single-purpose, mobile-first form that creates calendar events for completed activities with a calculated start time and optional duration, location and notes. Reusable shortcut links reduce repeat entry to a tap and a confirmation.

## User stories and acceptance criteria
1. As a new user, I can sign in with Google and securely connect Calendar once. Firebase identity persists, Calendar connection refreshes server-side, and denied/revoked consent explains how to reconnect. A public release uses external OAuth with required verification.
2. As a signed-in user, I can open home, tap Log event, and submit a required title to a writable calendar. The primary calendar is the fallback, writable calendars are paginated and listed, and current local date/time and duration 0 are defaults.
3. As a user, I can select a duration of 0/15/30/60 or custom nonnegative whole minutes. Without an explicit start, the log ends at the minute the form opened and starts duration minutes earlier; changing duration recalculates the start. A valid offset query (including zero), nonzero saved shortcut offset, or manual start edit fixes the start; subsequent duration changes adjust only the end. The event preserves the local UTC offset and elapsed duration for timed logs. The client represents instant logs with equal start/end and an unspecified-end marker; the server converts these to ordinary one-minute Google Calendar events without the unspecified-end flag, preserving the recorded start and its offset. Calendar displays one minute; the app retains the 0-minute option. Submission cannot run concurrently; uncertain repeated submissions retry an identical event ID.
4. As a user, I can enable automatic GPS and override/refresh/clear the result. Location uses five decimal places, never blocks submission and a late response cannot overwrite manual input.
5. As a repeat user, I can create/edit/delete shortcuts, select a duration, signed time offset and optional calendar override, open a prefilled log and copy a full URL. The URL includes entry title and optional stable shortcut ID. Title-only or deleted shortcut links still prefill the title. Shortcut defaults resolve only from the current user's settings, never a different account's data.
6. As a user, I can save my default logging calendar and GPS preference, view Google profile, sign out and disconnect Calendar. Preferences and shortcuts are account-scoped, live across clients, and protected by rules.
7. As a user, my unsent draft survives re-consent in the same tab. Confirmed writes display title, calendar, time and Google Calendar link, plus Log Another and Home; no false success on errors.
8. As a user, mobile/desktop layouts, keyboard navigation/focus, app icons, bookmarks and install behavior work across expected devices. Log entry focuses Title when empty, Notes when prefilled. Direct URLs rewrite correctly.

9. As a user, I can browse events from any readable calendar in daily Review, starting today and using my configured logging calendar when available. Previous/next, date selection and Today navigate the local civil day, including DST; the list expands recurring events and preserves chronological order, includes all-day/overlapping events and presents loading, empty, retry and reconnect states.
10. As a user, I can select a log entry to open a keyboard-accessible read-only dialog with title, full date, time range, elapsed duration, location, complete notes with safe formatting, and an optional Google Calendar link. Closing it returns focus to the selected entry. Review keeps a bounded temporary memory cache only while open.

## Implementation decisions
- GitHub Pages SPA (404.html route fallback); Firebase Google and email-link sign-in; native Firestore owner-only data with backend connection/state collections denied to client.
- Cloud Run Node 24 API authenticates Firebase bearer tokens; separate Google code flow obtains encrypted refresh token once, refreshes access server-side; Calendar API requests use server access tokens and never expose them to browser.
- Event data remains in Calendar; no history mirror. Backend authenticates connection ownership and validates inputs. Keep unauthorized writes impossible, account switch isolated and API errors honest.
- Stable shortcut ID disambiguates titles; link title remains explicit. Stale calendar override requires choice, never silently redirects to the wrong calendar.
- Date/time local, duration minutes, blank notes/location omitted. No offline event queue.
- Independent project, dedicated runtime and deployment identity, WIF; manually-triggered release after CI and acceptance.

## Testing decisions
- Behavioral test seams: pure domain event mapping + shortcut resolution; backend credential encryption; API request boundaries using a fake Calendar response or emulator; Firestore rules via emulator (two users and unauthenticated users); browser form and real OAuth/Calendar smoke tests.
- Tests cover success, invalid input, zero duration, timezone offset, DST, revoked grant, cross-account OAuth/state replay, double taps/lost response, pagination, GPS denial/late response/manual edit, stale calendar and shortcut deletion, account switching and direct navigation. Test in Chrome desktop, Android Chrome and installed shortcut; keyboard and accessibility.
- No live data changes without an explicit user test; use a dedicated test calendar and two tester identities.

## Out of scope
Offline event queue, editing/deleting past calendar events, automatic calendar creation, multi-provider integration, sharing, monetization, native Android widgets, analytics and shared portfolio SSO.

## Deployment adjustment
GitHub Pages serves the custom domain; the Cloud Run API is deployed from source using WIF. App authentication and Calendar account authorization are independent (see ADR 0002).


## Deep links and one-click auto-log
- Support entry, duration, offset, location, notes, calendar (exact ID first, then unique exact name) and exact confirm=true for automatic submission. No absolute date/time query support. Offset is signed elapsed minutes (truncated/clamped to ±10,080), applied once when the draft opens, defaulting to a nonzero shortcut offset or automatic timing (form-open time minus duration). Saved zero means automatic; URL offset=0 is explicit. Preserve the resolved instant and automatic completion anchor across DST, auto-submit, reconnect and retry; the log form only displays editable Date & time. Query values override shortcut then user defaults. Duration truncates/clamps; invalid values use the preset. Bound title/location/notes; escape notes as plain text.
- Preserve confirmed link intent through eligible app sign-in; Calendar reconnect restores a manual draft. Auto-submit requires a single exact confirm=true and nonblank title on eligible direct-looking/same-origin top-level navigation; known external referrers and embedded contexts require review, hidden tabs wait. Dashboard gestures retain a short-lived, single-use UID/URL-bound in-memory token and require PUSH navigation; invalid tokens cannot fall back to URL confirmation. Claimed history and OAuth returns never auto-submit. Referrers are only a heuristic, not authentication.
- Claim the current history entry before the write, persist the account-scoped draft/event ID for successful recovery or manual retry, clear pending state on success and show the receipt in memory. Reloading the clean route opens a fresh form. Never auto-retry a claimed entry. A newly opened confirmed bookmark is a fresh invocation.
- A missing/stale/ambiguous calendar or shortcut requires review. Explicit location overrides GPS; optional GPS gets a bounded 1.5-second window. Auto-log shortcut preference is an optional Firestore boolean, defaults false, and generates a confirmed URL for dashboard, Copy link and installed shortcut. Manifest IDs remain stable. Private custom params stay out of public manifest requests.

## UI refinement
- Retain the original app icon, navy/teal palette and simple native input controls. Use responsive layout, readable color tokens, clear focus, minimum 44px interactive targets, reduced motion, and system light/dark preferences.
- Keep all existing logging, duration/offset, shortcut editing and account actions in their original flows. Distinguish auto-log, loading/error and destructive states with explicit text, not color alone.
- Keep the static privacy policy crawlable and its policy text aligned with actual data use; use matching responsive light/dark styling.


## Installed capture
The main manifest exposes generic navigation shortcuts. A share POST opens a reviewable draft using only title, text and URL. Ignore all control parameters. Never send share input to the shortcut manifest. QR generation is local and loaded on demand. NFC writes a URL with overwrite disabled and a cancellable prompt. Generated links default to review even for Auto-log presets. P2 personalized manifest actions remain deferred.
