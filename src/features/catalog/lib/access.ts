import type { AppTier, OfflineApp, SuiteApp } from '@/types/domain';

/** The same tier rule as the private Storage bucket. Unknown plans have no Pro access. */
export function canAccessTier(tier: AppTier, hasPro: boolean): boolean {
  return tier === 'free' || hasPro;
}

/** Apply the same plan rule to locally cached catalog rows (including older deployments). */
export function catalogForPlan(apps: SuiteApp[], hasPro: boolean): SuiteApp[] {
  return apps.filter((app) => canAccessTier(app.tier, hasPro));
}

export function canDownloadApp(app: SuiteApp, hasPro: boolean): boolean {
  return app.kind === 'integrated' && !!app.htmlPath && canAccessTier(app.tier, hasPro);
}

/** A saved copy is not an entitlement. Respect both its original tier and the current catalog. */
export function canUseSavedApp(
  entry: OfflineApp,
  app: SuiteApp | undefined,
  hasPro: boolean,
  catalogAvailable: boolean,
): boolean {
  if (!canAccessTier(entry.tier, hasPro)) return false;
  if (!app) return !catalogAvailable;
  return canDownloadApp(app, hasPro) && app.htmlPath === entry.htmlPath;
}
