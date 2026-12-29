# Open findings from a code audit

Checked against `main` at 12c16ff5, drafted with Claude Code. "seen" means the function was run, "read" means it was traced in the code only, so please treat those as leads.

The more serious findings are sent as separate pull requests and are not repeated here.

## Bugs (92)

### API

- [ ] **low** The API accepts impossible dates and times such as 2026-13-45T99:99 when they carry no time zone. `server/api/formats.ts:338` (seen)

### Birthdays

- [ ] **low** A reload during the undo window brings a deleted birthday back as a ghost row, or twice after Undo. `public/pages/birthdays/data.ts:35` (read)

### Budget

- [ ] **low** Details and confirm dialogs show the household currency for bookings on an account in another currency. `public/pages/budget/dialogs/entry-read.ts:42` (read)
- [ ] **low** Deleting an entry someone else already deleted brings it back on screen with an error. `public/pages/budget/entry-actions.ts:148` (read)
- [ ] **low** The confirm button on a search result from another month does nothing. `public/pages/budget/entry-actions.ts:40` (read)
- [ ] **low** Previous or next month in Budget Reports can skip a month or do nothing near the end of a month. `public/pages/budget/format.ts:169` (seen)
- [ ] **low** Loan and subscription dialogs stack paired fields in one column: the two-column rule only matches inside the budget page. `public/styles/budget/loans.css:356` (read)
- [ ] **low** CSV export misses recurring entries for months nobody has opened, so totals come out too low. `server/routes/budget/entries.js:222` (read)
- [ ] **low** Deleting an earlier loan payment makes 'Mark as paid' fail with 'already paid' for the next installment. `server/routes/budget/helpers.js:1105` (read)
- [ ] **low** A loan entered as fully pre-paid can be marked paid and still show a few cents remaining. `server/routes/budget/loans.js:322` (read)

### Calendar

- [ ] **medium** Saving an imported weekly series unchanged can rewrite its rule and drop WKST, moving occurrences to other weeks. `public/rrule-ui.ts:852` (seen)
- [ ] **medium** A recurring timed event lasting several days is missing from views that start after that occurrence began. `server/services/calendar-events.js:673` (seen)
- [ ] **medium** Moving a series can leave an occurrence with an edited end or start ending before it begins. `server/services/calendar-occurrence-overrides/series.js:254` (read)
- [ ] **low** If saving the reminder fails after creating an event, saving again creates a duplicate event. `public/pages/calendar/event-save.ts:461` (read)
- [ ] **low** The Up next sidebar stays stale after creating or editing a single event. `public/pages/calendar/page-listeners.ts:73` (read)
- [ ] **low** If the answer to a Google upload is lost, the event is uploaded again and ends up duplicated. `server/services/google-calendar/outbound.js:388` (read)
- [ ] **low** Events without a title from Google or ICS are stored as '(kein Titel)' in every household language. `server/services/google-calendar/sync.js:377` (read)
- [ ] **low** A weekdays-only daily series is pushed to Outlook as every day, weekends included. `server/services/outlook-calendar.js:563` (seen)
- [ ] **low** Editing a synced CalDAV event or task strips the text from its alarms before sending it back. `server/utils/ics-patch.js:190` (seen)

### Contacts

- [ ] **low** Selection mode stays on after leaving Contacts and returns without its Cancel button. `public/pages/contacts/index.ts:35` (read)

### Dashboard

- [ ] **low** Phone customize offers options on hidden tiles, but they are discarded on save. `public/pages/dashboard/customize/controls.ts:223` (read)
- [ ] **low** Refreshing the weather while customizing redraws the old tile arrangement. `public/pages/dashboard/session/draw.ts:184` (read)
- [ ] **low** On a phone with its own layout, a data refresh can collapse rows that then reappear at once. `public/pages/dashboard/session/refresh.ts:20` (read)
- [ ] **low** Your own shift row in the Today list never shows your person mark. `public/pages/dashboard/today/cockpit-model.ts:97` (read)
- [ ] **low** In right-to-left languages the wide weather tile puts its extra padding on the wrong side. `public/styles/dashboard/weather.css:667` (read)

### Documents

- [ ] **medium** Retrying a partly failed multi file upload sends the files already uploaded again, creating duplicates. `public/pages/documents/dialogs/document-save.ts:150` (read)
- [ ] **medium** In the phone PDF viewer, scrolling back up in a long file can blank a page that is on screen and leave it blank. `public/pages/documents/dialogs/viewer-pdf.ts:199` (read)
- [ ] **medium** A successful WebDAV connection test reloads the form, wiping the typed settings and hiding the success message. `public/settings/pages/documents-storage.ts:299` (read)
- [ ] **low** A slow earlier DMS search can overwrite newer results, even showing them under the wrong DMS account. `public/pages/documents/dialogs/dms-link.ts:147` (read)
- [ ] **low** The text viewer shows a server error response as if it were the content of the document. `public/pages/documents/dialogs/viewer.ts:352` (read)
- [ ] **low** Undo of a document delete after the list reloaded shows it twice, or puts it in the Archived list. `public/pages/documents/document-actions.ts:183` (read)
- [ ] **low** Hovering or tapping a selected document card removes its selection ring. `public/styles/documents/card-and-viewer.css:52` (read)
- [ ] **low** Folder upload reports .DS_Store and other dotfiles as an unsafe path, not as unsupported files. `public/utils/folder-upload.ts:281` (seen)

### Expenses

- [ ] **low** A member with an open balance can be removed from a group, and the debt then cannot be settled. `server/routes/split-expenses/groups.ts:417` (read)
- [ ] **low** Recurring shared expenses are not booked until an hour after start, and catch up only one date per hour. `server/services/split-expenses-scheduler.js:259` (read)

### Extensions

- [ ] **medium** One failed request while an admin opens an extension page switches that extension off for the whole household. `public/shell/router/render-page.ts:380` (read)

### Health

- [ ] **medium** Quick add on the Health overview can save a measurement or activity under a person other than the one selected. `public/pages/health/fab.ts:182` (read)
- [ ] **medium** A double tap on the period started button creates two periods for the same day. `public/pages/health/views/cycle.ts:319` (read)
- [ ] **medium** Medication adherence counts doses from before the medicine was added, so a new plan shows about 14% after one dose. `public/utils/health-meds.ts:206` (seen)
- [ ] **low** Saving a day log again turns symptoms with no grade into 'light', changing pain averages and trends. `public/pages/health/dialogs/day-log.ts:90` (read)
- [ ] **low** The Health overview keeps old values after new measurements or period entries made in other tabs. `public/pages/health/views/overview.ts:38` (read)
- [ ] **low** When a period is late, logs after the expected start belong to no cycle and drop out of the statistics. `public/shared/health-cycle/phases.ts:39` (read)

### Housekeeping

- [ ] **medium** A visit deleted just before closing the app can come back, because the delete is not sent with keepalive. `public/pages/housekeeping/visit-actions.ts:93` (read)
- [ ] **low** Saving a visit opened from the calendar draws the Staff list under the selected Visits tab. `public/pages/housekeeping/deep-link.ts:56` (read)
- [ ] **low** For an hourly worker the payment task keeps the check-in amount of 0, even after check-out computes the pay. `server/routes/housekeeping/visits.ts:655` (read)

### Inventory

- [ ] **medium** A tracked date missing its label or date is silently dropped on save, together with its reminder. `public/pages/inventory/dialogs/tracked-dates.ts:158` (read)

### Layout

- [ ] **low** On desktop in right-to-left languages a floating add button can jump to the wrong side. `public/styles/layout/page-fab.css:342` (read)

### Links

- [ ] **medium** A quick link typed as name:port without http, such as jellyfin.local:8096 or localhost:3000, is refused. `public/shared/quick-link-url.ts:73` (seen)

### Meals

- [ ] **medium** Weekly meals are missing from the dashboard and the shopping import until someone opens that week in Meals. `server/services/meals-slices.ts:81` (read)
- [ ] **low** Stepping weeks quickly on a slow connection can show the meals of the wrong week. `public/pages/meals/data.ts:22` (read)

### Navigation

- [ ] **medium** After signing in, pressing Back keeps returning to the dashboard, so the app cannot be left that way. `public/utils/router-navigate.ts:684` (read)
- [ ] **low** Each logout and login without reload adds another set of menu and keyboard listeners, so actions fire twice. `public/shell/router/app-shell.ts:398` (read)
- [ ] **low** After a language change, 'Set status' in the account menu stays in the old language until reload. `public/shell/router/sidebar-account.ts:201` (read)

### Notes

- [ ] **low** Ticking then quickly unticking a box shows a false conflict message and leaves the box ticked. `public/pages/notes/checklist.ts:58` (read)
- [ ] **low** Ticking a checklist box in an open note makes closing it ask to discard changes, although it is saved. `public/pages/notes/dialogs/note-editor.ts:219` (read)
- [ ] **low** Asterisks inside code spans or link addresses become italics or bold, which garbles the code or breaks the link. `public/utils/html.ts:59` (seen)

### Notifications

- [ ] **low** Tapping an ntfy or Gotify reminder opens nothing, because the link is sent as a relative path. `server/services/notification-providers/ntfy.js:57` (read)

### Pantry

- [ ] **medium** Restocking a used up batch keeps its old expiry date, so the new food can show as expired. `server/routes/pantry.js:565` (read)
- [ ] **low** Pantry keeps the first set of shopping lists, so a list created later is ignored until a full reload. `public/pages/pantry/data.ts:50` (read)

### Photos

- [ ] **low** Using two fingers on the photo crop makes the picture jump, because both pointers are treated as one drag. `public/utils/avatar-crop.ts:208` (read)

### Recipes

- [ ] **medium** Scaling a range quantity changes only the first number, so 2-3 doubled becomes 4-3. `public/utils/scale-quantity.ts:116` (seen)
- [ ] **low** A duplicated recipe loses its meal types and is offered for every meal. `public/pages/recipes/recipe-actions.ts:83` (read)
- [ ] **low** With Tandoor under a subpath, syncing more than one page of recipes fails because the path is doubled. `server/services/recipe-providers/tandoor.js:174` (read)

### Rewards

- [ ] **medium** On the admin catalog tab, deactivated rewards disappear because the overview overwrites the full list. `public/pages/rewards/data.ts:16` (read)
- [ ] **low** The history person filter can draw over another tab, and offline it fails with no message. `public/pages/rewards/views/ledger.ts:149` (read)

### Schedule

- [ ] **medium** A double tap on Save in the schedule create dialog creates two identical extra shifts or plans. `public/pages/schedule/dialogs/create.ts:173` (read)
- [ ] **medium** Editing an extra shift range can get stuck after one delete, and every retry adds another set of duplicates. `public/pages/schedule/dialogs/create.ts:315` (read)

### Search

- [ ] **low** A slow old search answer can replace the newer results, or the hint shown after you clear the field. `public/shell/router/search-palette.ts:255` (read)
- [ ] **low** The command palette finds nothing for hyphenated names such as E-Mail, even when typed exactly. `public/utils/search-sections.ts:202` (seen)

### Settings

- [ ] **medium** The default sync target setting never offers Outlook calendars, and a stored Outlook target shows as unavailable. `public/settings/pages/personal-calendar.ts:228` (read)
- [ ] **low** Assignee menus in sync settings keep the old member list until the app is fully reloaded. `public/settings/family-users.ts:83` (read)
- [ ] **low** Moving from one meal name field to the next loses focus because all fields are disabled while saving. `public/settings/pages/modules-kitchen.ts:494` (read)
- [ ] **low** Adding a notification channel wipes unsaved text in the other channel forms. `public/settings/pages/notifications.ts:429` (read)
- [ ] **low** A double tap on Save creates two identical notification channels, so every notification arrives twice. `public/settings/pages/notifications.ts:443` (read)
- [ ] **low** When a non admin changes date or time format, the regional number format is lost until the app reloads. `public/settings/pages/personal-appearance/region.ts:466` (seen)
- [ ] **low** The iCloud reminders note sits stuck to the account header: a second CSS rule removes its top margin. `public/styles/settings/components.css:254` (read)

### Shopping

- [ ] **low** Setting quantity 0 when moving items to the pantry stores 1 instead. `public/pages/shopping/dialogs/pantry-transfer.ts:164` (read)
- [ ] **low** A list being deleted can reappear after a live refresh, and Undo then shows it twice. `public/pages/shopping/events.ts:292` (read)
- [ ] **low** Reordering during the undo window brings a deleted item back as a ghost row. `public/pages/shopping/views/reorder.ts:154` (read)
- [ ] **low** Items imported from the meal plan or pantry reach a mirrored CalDAV list only at the next sync. `server/routes/shopping/handover.ts:238` (read)

### Split

- [ ] **low** Returning to Split with the Archived filter or a search set lists unfiltered active groups instead. `public/pages/split-expenses/data.ts:49` (read)

### Subscriptions

- [ ] **medium** Editing a subscription brings back a dismissed renewal reminder and can notify again for the same payment. `server/routes/subscription-helpers.ts:41` (read)
- [ ] **low** A deleted subscription stays in the totals and charts after the undo window ends. `public/pages/subscriptions/actions.ts:88` (read)

### Tasks

- [ ] **medium** On desktop, More then Done by saves the task, but the detail column still shows it open with its buttons disabled. `public/components/task-detail/index.ts:196` (read)
- [ ] **medium** If one task is rejected during bulk done or open, the others change on the server but the list is not reloaded. `public/pages/tasks/bulk.ts:114` (read)
- [ ] **medium** If the reminder or document step fails after creating a task, saving again creates a second task. `public/pages/tasks/dialogs/task-save.ts:262` (read)
- [ ] **medium** A recurring task completed from a synced reminder list gets no next occurrence in Yuvomi. `server/services/caldav-reminders-sync.js:547` (read)
- [ ] **low** When loading tags fails, the tag manager says there are no tags instead of showing an error. `public/components/tag-manager.ts:123` (read)
- [ ] **low** A slow older task request can overwrite a newer one, so archived or done tasks show up in the open list. `public/pages/tasks/data.ts:138` (read)
- [ ] **low** After Retry on a load error, tapping a tag chip no longer filters the list. `public/pages/tasks/views/card.ts:523` (read)
- [ ] **low** The next occurrence of a recurring task loses its linked documents. `server/routes/tasks/recurrence.ts:406` (read)

### Waste

- [ ] **medium** A changed label mapping is not applied on refresh while the remote calendar answers that nothing has changed. `server/services/waste-store.js:681` (read)

## Speed (18)

### Budget

- [ ] **low** The Accounts tab fetches accounts again on every redraw and paints twice, which can lose focus or an open menu. `public/pages/budget/views/body.ts:373` (read)

### Dashboard

- [ ] **medium** With auto location on, every dashboard visit saves preferences even when unchanged, and the next visit reloads all. `public/pages/dashboard/weather.ts:379` (read)
- [ ] **low** Cycle, schedule and waste tile data load one after another before the dashboard appears. `public/pages/dashboard/session/start.ts:347` (read)
- [ ] **low** Wall mode adds new window listeners on every redraw, so a tablet left on keeps piling them up. `public/pages/dashboard/wall/surface.ts:232` (read)

### Documents

- [ ] **low** The Documents page waits for members and folders before it even asks for the documents. `public/pages/documents/index.ts:210` (read)

### Expenses

- [ ] **low** After each shared expense save or delete, totals and group data reload one after the other. `public/pages/split-expenses/dialogs/expense.ts:237` (read)

### Extensions

- [ ] **low** Every visible tab asks for the module list every 30 seconds, even with no extension installed. `public/shell/router/session-sync.ts:208` (read)

### Health

- [ ] **low** The cycle tab fetches its settings in a second round trip on every open and after every save. `public/pages/health/views/cycle.ts:128` (read)
- [ ] **low** The Prevention tab loads types and records one after the other on first open. `public/pages/health/views/prevention.ts:48` (read)

### Housekeeping

- [ ] **low** Marking a visit paid or unpaid from its report loads the whole page data twice. `public/pages/housekeeping/dialogs/visit-report.ts:93` (read)

### Rewards

- [ ] **low** Rewards overview and requests load one after the other on each tab switch and action. `public/pages/rewards/data.ts:14` (read)

### Schedule

- [ ] **low** The schedule makes one extra request per pattern on every load and after every save. `public/pages/schedule/data.ts:32` (read)

### Screensaver

- [ ] **low** A hidden tab still starts the screensaver and keeps downloading photos in the background. `public/components/photo-screensaver.ts:322` (read)

### Settings

- [ ] **low** The family settings page loads about five requests one after another. `public/settings/pages/admin-family.ts:78` (read)
- [ ] **low** The account page waits for three requests one after another before it draws anything. `public/settings/pages/personal-account.ts:107` (read)
- [ ] **low** Google, Apple and Outlook calendar settings appear only after all CalDAV account requests finish. `public/settings/pages/sync-calendar.ts:168` (read)

### Subscriptions

- [ ] **low** One unused currency rate left in the cache makes every load call Fixer again, using up the monthly quota. `server/services/subscription-rates.js:17` (seen)

### Tasks

- [ ] **low** Opening a task from dashboard or calendar chains requests one after another before the sheet opens. `public/pages/tasks/index.ts:235` (read)

## Tooling

- [ ] **medium** `npm run typecheck` prints "ok" when `tsc` is killed for lack of memory; the key count drops far below the baseline. `scripts/check-tsc-baseline.ts` (seen)
