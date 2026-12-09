import { useNavigate } from 'react-router-dom';
import { FileUp, History } from 'lucide-react';
import { Skeleton } from '../ui';
import { useFinancialHealth } from '../../hooks/api/useInsights';
import { useHealthStrings } from './strings';
import { HealthHero } from './HealthHero';
import { CashTimeline } from './CashTimeline';
import { InsightsPanel } from './InsightsPanel';

/** Dashboard top for the current month: data quality, free-to-spend, timeline, insights. */
export const FinancialHealthSection = ({ householdId }: { householdId: string | null | undefined }) => {
  const { data: health, isLoading, isError } = useFinancialHealth(householdId);
  const { tr, dateFmt } = useHealthStrings();
  const navigate = useNavigate();

  if (isLoading) return <Skeleton className="mb-6 h-56 rounded-2xl" />;
  if (isError || !health || !householdId) return null;

  const dq = health.dataQuality;
  const staleParts = dq.staleAccounts.map((a) => tr('accountStale', { name: a.name, date: a.lastTransactionDate ? dateFmt(a.lastTransactionDate) : '—' }));
  if (staleParts.length === 0 && dq.daysSinceLastActivity !== null && dq.daysSinceLastActivity > 4) {
    staleParts.push(tr('noActivity', { days: dq.daysSinceLastActivity }));
  }

  return (
    <section aria-label={tr('healthTitle')}>
      {staleParts.length > 0 && (
        <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 sm:flex-row sm:items-center">
          <History className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <p className="flex-1 text-sm text-content">
            <strong>{tr('dataStale')}.</strong> {tr('dataStaleBody', { accounts: staleParts.join(' · ') })}
          </p>
          <button
            type="button"
            onClick={() => navigate(`/app/import${dq.staleAccounts[0] ? `?account=${dq.staleAccounts[0].accountId}` : ''}`)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:opacity-75"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {tr('importStatement')}
          </button>
        </div>
      )}
      <HealthHero health={health} />
      <CashTimeline health={health} />
      <InsightsPanel health={health} householdId={householdId} />
    </section>
  );
};
