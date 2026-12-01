// Run with: npm test
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planSettingsSync, rowToSettings, settingsToRow } from './settings.ts';

const on = { wallets: true };
const off = { wallets: false };
const clear = { remoteNeedsSealing: false };

describe('synced settings', () => {
  it('push a local change not synced yet, whatever the account has', () => {
    assert.deepEqual(planSettingsSync(off, true, on, clear), { push: off, adopt: null });
    assert.deepEqual(planSettingsSync(on, true, null, clear), { push: on, adopt: null });
  });

  it('adopt the account value when nothing changed here', () => {
    assert.deepEqual(planSettingsSync(off, false, on, clear), { push: null, adopt: on });
    assert.deepEqual(planSettingsSync(on, false, on, clear), { push: null, adopt: null });
  });

  it('with no row yet, seed only a non-default value', () => {
    // A device that had wallets on before this sync existed fills the account in…
    assert.deepEqual(planSettingsSync(on, false, null, clear), { push: on, adopt: null });
    // …and a new device or browser with the defaults doesn't turn it off for the others.
    assert.deepEqual(planSettingsSync(off, false, null, clear), { push: null, adopt: null });
  });

  it('write again a row left in clear on an encrypted account', () => {
    assert.deepEqual(planSettingsSync(on, false, on, { remoteNeedsSealing: true }), { push: on, adopt: null });
  });

  it('read a row in clear, and treat a missing value as the default', async () => {
    assert.deepEqual(await rowToSettings(null, { owner_id: 'u1', wallets: true, payload: null }, 'u1'), {
      settings: on,
      plain: true,
    });
    assert.deepEqual(await rowToSettings(null, { owner_id: 'u1', wallets: null, payload: null }, 'u1'), {
      settings: off,
      plain: true,
    });
    assert.deepEqual(await settingsToRow(null, on, 'u1'), { owner_id: 'u1', wallets: true, payload: null });
  });

  it('refuse an encrypted row without the key', async () => {
    await assert.rejects(rowToSettings(null, { owner_id: 'u1', wallets: null, payload: 'v1.abc' }, 'u1'));
  });
});
