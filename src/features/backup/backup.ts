import { backupToJson, buildBackup, mergeRecords, readBackup, totalChanges, type BackupError } from '@/domain/backup';
import { toISODate } from '@/domain/dates';
import { t } from '@/i18n/messages/backup';
import { confirm, notify, shareText } from '@/lib/dialogs';
import { pickTextFile } from '@/lib/pickFile';
import { importRecords, readState } from '@/store/store';

/** Saves every record as a JSON file, the same way as the CSV export (share sheet / download). */
export async function exportBackup(): Promise<void> {
  const { contacts, recurring, groups, movements, expenses } = readState();
  if (contacts.length + recurring.length + groups.length + movements.length + expenses.length === 0) {
    notify(t('nothingToBackupTitle'), t('nothingToBackupMessage'));
    return;
  }
  const backup = buildBackup({ contacts, recurring, groups, movements, expenses });
  await shareText(backupToJson(backup), `pagaret-${toISODate(new Date())}.json`);
}

const SHOWN_ERRORS = 5;

function describeErrors(errors: BackupError[]): string {
  if (errors.some((e) => e.code === 'notBackup')) return t('notBackup');
  if (errors.some((e) => e.code === 'version')) return t('newerVersion');
  const lines = errors.slice(0, SHOWN_ERRORS).map(({ path, code }) => {
    switch (code) {
      case 'missing':
        return t('errMissing', { path });
      case 'duplicate':
        return t('errDuplicate', { path });
      case 'reference':
        return t('errReference', { path });
      default:
        return t('errInvalid', { path });
    }
  });
  const more = errors.length - SHOWN_ERRORS;
  return [t('invalidIntro'), ...lines.map((l) => `• ${l}`), ...(more > 0 ? [t('moreErrors', { count: more })] : [])].join('\n');
}

/**
 * Picks a backup file, validates it, shows what it would change and, once confirmed, merges it
 * by id in one update. Call it straight from a press handler (the web file dialog needs it).
 */
export async function restoreBackup(): Promise<void> {
  let picked;
  try {
    picked = await pickTextFile('json');
  } catch {
    notify(t('invalidTitle'), t('readFailed'));
    return;
  }
  if (!picked) return;

  const state = readState();
  const result = readBackup(picked.text, state);
  if (!result.ok) {
    notify(t('invalidTitle'), describeErrors(result.errors));
    return;
  }
  const { summary } = mergeRecords(state, result.backup);
  const { added, updated } = totalChanges(summary);
  if (added + updated === 0) {
    notify(t('upToDateTitle'), t('upToDateMessage'));
    return;
  }
  if (!(await confirm(t('restoreTitle'), t('restoreSummary', { added, updated }), t('restore')))) return;
  const done = totalChanges(importRecords(result.backup));
  notify(t('restoredTitle'), t('restoredMessage', done));
}
