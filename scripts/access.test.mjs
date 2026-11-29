import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canAccessTier,
  catalogForPlan,
  canDownloadApp,
  canUseSavedApp,
} from '../src/features/catalog/lib/access.ts';

const freeApp = { id: 'free', tier: 'free', kind: 'integrated', htmlPath: 'free.html' };
const proApp = { id: 'pro', tier: 'pro', kind: 'integrated', htmlPath: 'pro.html' };
const savedFree = { appId: freeApp.id, tier: freeApp.tier, htmlPath: freeApp.htmlPath };
const savedPro = { appId: proApp.id, tier: proApp.tier, htmlPath: proApp.htmlPath };

test('Free users see only Free apps, including in a previously cached full catalog', () => {
  assert.deepEqual(catalogForPlan([freeApp, proApp], false), [freeApp]);
  assert.deepEqual(catalogForPlan([freeApp, proApp], true), [freeApp, proApp]);
  assert.deepEqual(catalogForPlan([proApp], false), []);
});

test('Listing and download eligibility follow the same plan', () => {
  for (const hasPro of [false, true]) {
    const apps = [freeApp, proApp];
    assert.deepEqual(
      catalogForPlan(apps, hasPro),
      apps.filter((app) => canDownloadApp(app, hasPro)),
    );
  }
});

test('Free accounts can download Free integrated apps only', () => {
  assert.equal(canAccessTier('free', false), true);
  assert.equal(canAccessTier('pro', false), false);
  assert.equal(canDownloadApp(freeApp, false), true);
  assert.equal(canDownloadApp(proApp, false), false);
});

test('Pro and admin accounts can download both tiers, but not external or missing files', () => {
  assert.equal(canDownloadApp(freeApp, true), true);
  assert.equal(canDownloadApp(proApp, true), true);
  assert.equal(canDownloadApp({ ...proApp, kind: 'external' }, true), false);
  assert.equal(canDownloadApp({ ...proApp, htmlPath: null }, true), false);
});

test('offline access follows plan, including after downgrades', () => {
  assert.equal(canUseSavedApp(savedFree, freeApp, false, true), true);
  assert.equal(canUseSavedApp(savedPro, proApp, true, true), true);
  assert.equal(canUseSavedApp(savedPro, proApp, false, true), false);
  assert.equal(canUseSavedApp(savedPro, undefined, false, false), false);
});

test('current catalog authorization takes precedence over saved metadata', () => {
  assert.equal(canUseSavedApp(savedFree, { ...freeApp, tier: 'pro' }, false, true), false);
  assert.equal(canUseSavedApp(savedPro, { ...proApp, tier: 'free' }, false, true), false);
  assert.equal(canUseSavedApp(savedPro, { ...proApp, htmlPath: 'new.html' }, true, true), false);
  assert.equal(canUseSavedApp(savedPro, { ...proApp, kind: 'external' }, true, true), false);
  assert.equal(canUseSavedApp(savedPro, undefined, true, true), false);
});

test('authorized copies remain usable when the catalog is unavailable offline', () => {
  assert.equal(canUseSavedApp(savedFree, undefined, false, false), true);
  assert.equal(canUseSavedApp(savedPro, undefined, true, false), true);
});
