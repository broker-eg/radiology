import { queryClient } from '@/lib/queryClient';
import type { SuiteApp } from '@/types/domain';
import { exportAppHtml } from '../api/catalogService';
import { htmlQuery } from '../hooks/useCatalog';

/** A new standalone tab checks Storage permissions when connected; offline uses the saved copy. */
export function fetchAppHtmlForTab(app: SuiteApp, connected: boolean): Promise<string> {
  return connected ? exportAppHtml(app.id) : queryClient.fetchQuery(htmlQuery(app));
}
