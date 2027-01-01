# Expense Tracker — revival (1.1.0)

Offline personal spending and income tracker for Android, using React Native, Expo and SQLite. Original Android app ID: `com.snehasis.debbarman.expensetracker`.

## Development

```bash
npm ci
npm test
npm run typecheck
npm run lint
npx expo start
```

The dashboard filters by month, year and transaction type, and summarizes categories. Add/edit transactions, record payment method, delete individual entries with confirmation, or export a CSV. All financial records are stored locally. Releasing a new Android build preserves the historical package identity; older `db.db` records are imported into `expenses.db` with a durable per-record migration marker. Neither database is dropped on startup. Legacy dates/amounts that cannot be interpreted remain in the original database.

## Smart Scan (Android preview)

Smart Scan uses bundled ML Kit Latin OCR for receipt photos and screenshots (no model download or cloud inference), an INR-aware completed-transaction parser for manually pasted SMS, and a small instance-based local category classifier that learns from previously saved merchant notes. Scan suggestions are editable, and matching date, amount and type warn about possible duplicates before saving. No SMS permission or automatic inbox scraping. Camera capture uses a temporary private file; selected source images are not changed. Only reviewed transaction fields are saved. Google ML Kit may collect operational metrics; review the SDK disclosure before release.

Budget & Insights adds a persistent monthly spending limit, month-to-date comparison with the same days of the previous month, top spending category and approximate recurring expense suggestions.

## Optional automatic SMS (standalone Android preview only)

The preview can opt in to the Android restricted RECEIVE_SMS permission for **new** messages, not READ_SMS or SEND_SMS. A system-protected receiver extracts only completed INR debit/credit candidates from likely service senders, rejects OTP/pending/failed/personal-number alerts, and stores only sanitized candidate fields plus a local deduplication digest. Pending review is capped at 100 and normally expires after 30 days. It warns of possible duplicates and saves approved records idempotently; disabling clears unsaved candidates. Manual text/OCR remains available even if permission is blocked. Delivery is subject to Android installer allowlisting, OS settings, and force-stop behavior. No network-based inference or access to historical SMS.

Default app.json intentionally blocks RECEIVE_SMS for any production build; the CI-isolated .preview package alone enables it for testing. Google Play may approve SMS-based money management exceptions case-by-case. Before any production build enabling SMS, recover the original console, complete the required permissions declaration and truthful Data Safety/Privacy disclosures, obtain Play approval, verify actual device permission and update app.json explicitly. Do not submit the preview or bypass installer restrictions.

## Local financial planning and searchable history

The Plan tab supports savings goals with a target, current savings and deadline, contribution tracking, a remaining balance and a monthly contribution estimate. Monthly bills support an amount, next due date, monthly day anchor, overdue/upcoming badges and manual payment confirmation. End-of-month anchors are preserved through short months; marking a bill paid advances one scheduled occurrence, without sending money or generating another expense. Planning records are separate from the transaction ledger. Delete an individual planning record to remove it.

The History tab searches merchant notes, category, payment method, amount and date, with transaction-type, month and category filters and newest/largest sorting. Matching expense/income totals update with filters. Tap a row to edit the stored transaction using the existing form.

## Release checklist (not yet published)

- SDK 56 targets Android API 36; generate native code and confirm the manifest and 16KB native-library alignment on a built AAB. Run an actual Android upgrade test from the old APK with representative legacy records before rollout.
- Confirm access to the **original** Google Play Console app, including current versionCode and signing/upload key. Verify the proposed versionCode exceeds the latest artifact. Do not create a second listing if the original is recoverable.
- Confirm the original EAS project is accessible, and use trusted credentials only. The old tracked Play service-account key has been removed from this source tree. The account owner must revoke that exposed key in Google Cloud; repository history still contains it. Never use or re-add it.
- Review the privacy policy draft, validate manifest and SDK data behavior, then publish the final policy and submit accurate Data safety and financial-feature declarations.
- Run `eas build --platform android --profile preview` to test an APK; then `eas build --platform android --profile production` to create a signed AAB using the original upload key. Do not submit with a different key unless Play Console has approved an upload-key reset.
- Start with internal testing. Confirm add/edit/delete, month/year filters, income vs expense, migration, CSV sharing, and cold-start without network. Only then submit for review.

No banking APIs, ads, analytics or automatic data upload are implemented. CSV export is user-initiated.
