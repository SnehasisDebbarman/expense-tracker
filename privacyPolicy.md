# Expense Tracker — Privacy Policy (draft for release)

Last updated: 1 January 2027

Expense Tracker is an offline expense and income tracking app. It does not require an account. Transactions (amounts, dates, categories, payment method, and optional notes) are stored in a local SQLite database on your device. The app does not send this information to the developer, use advertising identifiers, or include analytics or advertising SDKs. There is no bank linking, historical SMS inbox reading, location tracking, or payment processing.

Smart Scan uses the bundled Google ML Kit text recognition model on Android to process only an image you choose or photograph, without uploading the image or recognized text. Google documents that ML Kit may collect operational metrics (https://developers.google.com/ml-kit/terms). Pasted bank alerts are parsed in the app; the manual feature needs no inbox permission. An optional Android preview feature receives only new SMS after explicit opt-in and OS permission. It filters completed INR transactions locally and discards non-financial alerts, OTPs and personal senders. It stores only extracted transaction fields and local duplicate fingerprints, not raw messages, sender numbers, or account references. Unreviewed suggestions are capped at 100 and retained for up to 30 days; disabling automatic detection erases pending suggestions and duplicate markers. Approved transactions remain in SQLite. No sending SMS or historic inbox access. The production build currently blocks receiving permission pending Google Play approval. Only transaction fields you review and save are retained in SQLite. The app uses matching previous transaction notes for local category suggestions. Temporary camera photos are deleted after processing; original photos remain in your gallery if you selected them.

When you choose Export to CSV, the app creates a local file and opens the device's sharing interface. You choose whether and where to share it. Any recipient or cloud service you select handles that copy under its own policy. CSV files may contain financial information; share them only with trusted recipients.

You can delete the app's transaction records using the settings reset action. Existing exported copies and device backups must be deleted separately. Uninstalling the app removes its local app data. The app does not store a copy on a developer server.

Google Play handles distribution and installation under Google's own privacy policy. The developer does not receive your account details through this app.

For questions, use the contact details shown on the official Google Play listing. This draft must be reviewed against the final release build and published at a publicly accessible URL before submission.
