/**
 * Feature switches decided at build time (EXPO_PUBLIC_* variables are inlined into the app).
 *
 * receiptPhotos: receipt photos on movements. Off by default because photos use Supabase
 * Storage (a paid-plan concern). To turn it on:
 *   1. Run supabase/migrations/0003_receipts.sql and redeploy supabase/functions/delete-account.
 *   2. Set EXPO_PUBLIC_RECEIPT_PHOTOS=1 (in .env.local or the EAS environment) and rebuild.
 * The "expo-image-picker" config plugin stays in app.json even while this is off: the native
 * module is linked anyway, and App Store Connect flags a binary that references the photo
 * library or camera without their purpose strings (ITMS-90683).
 *
 * encryption: offers end-to-end encryption of the synced data (Ajustos → Xifratge). Reading
 * encrypted data, and refusing to sync in clear once an account is encrypted, work regardless.
 * To turn it on:
 *   1. Run supabase/migrations/0007_encryption.sql.
 *   2. Ship an app version that includes it to every device first: older versions can't read
 *      encrypted rows (they show them empty and their writes are rejected by the database).
 *   3. Set EXPO_PUBLIC_ENCRYPTION=1 and rebuild.
 */
export const features = {
  receiptPhotos: process.env.EXPO_PUBLIC_RECEIPT_PHOTOS === '1',
  encryption: process.env.EXPO_PUBLIC_ENCRYPTION === '1',
} as const;
