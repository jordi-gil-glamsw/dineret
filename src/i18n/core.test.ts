import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveLocale } from './core.ts';

describe('resolveLocale', () => {
  it('uses the first supported language in the device preference order', () => {
    assert.equal(resolveLocale(['ca-ES', 'es-ES']), 'ca');
    assert.equal(resolveLocale(['fr-FR', 'es-ES', 'en-US']), 'es');
    assert.equal(resolveLocale(['de-DE', 'ca-ES-valencia']), 'ca');
    assert.equal(resolveLocale(['es-MX']), 'es');
  });

  it('falls back to English when no preferred language is supported', () => {
    assert.equal(resolveLocale(['fr-FR', 'de-DE']), 'en');
    assert.equal(resolveLocale([]), 'en');
    assert.equal(resolveLocale([null, '']), 'en');
  });
});
