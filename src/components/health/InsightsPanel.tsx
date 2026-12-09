import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, Info, Repeat } from 'lucide-react';
import { Button, Card, SectionHeader } from '../ui';
import { useCurrency } from '../../context/CurrencyContext';
import { useDemoBlur } from '../../context/DemoBlurContext';
import { useToastContext } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/format';
import { useUpdateRecurringTransaction } from '../../hooks/api/useRecurringTransactions';
import type { FinancialHealth, Insight } from '../../hooks/api/useInsights';
import { useHealthStrings } from './strings';
import { useCategoryLabel } from './useCategoryLabel';
import { RecategorizeModal } from './RecategorizeModal';

const severityStyle = {
  critical: { icon: AlertOctagon, className: 'text-negative', bg: 'bg-negative-soft' },
  warning: { icon: AlertTriangle, className: 'text-warning', bg: 'bg-warning/10' },
  info: { icon: Info, className: 'text-info', bg: 'bg-info/10' },
} as const;

/** Honest, specific insights with an action each. */
export const InsightsPanel = ({ health, householdId }: { health: FinancialHealth; householdId: string }) => {
  const { tr, dateFmt } = useHealthStrings();
  const { baseCurrency } = useCurrency();
  const { isBlurred } = useDemoBlur();
  const navigate = useNavigate();
  const label = useCategoryLabel(health.customCategories);
  const updateRule = useUpdateRecurringTransaction();
  const { success } = useToastContext();
  const [recatOpen, setRecatOpen] = useState(false);
  const [showRecurring, setShowRecurring] = useState(false);
  const money = (v: number) => formatCurrency(v, baseCurrency);

  const text = (i: Insight): string => {
    const d = i.data;
    switch (i.kind) {
      case 'negative_balance':
        return tr('i_negative_balance', { date: dateFmt(d.date), value: money(d.lowest.balance) });
      case 'overdue_bills':
        return tr('i_overdue_bills', { count: d.count, value: money(d.total) });
      case 'category_pace':
        return tr('i_category_pace', { category: label(d.categoryName), projected: money(d.projected), pct: d.vsAveragePct, average: money(d.average) });
      case 'budget_projection':
        return tr('i_budget_projection', { category: label(d.categoryName), projected: money(d.projected), budget: money(d.budget) });
      case 'unusual_purchases':
        return tr('i_unusual_purchases', {
          items: (d.items as Array<{ description: string | null; amount: number }>).map((x) => `${x.description || '—'} (${money(x.amount)})`).join(', '),
        });
      case 'small_purchases':
        return tr('i_small_purchases', { count: d.count, value: money(d.total) });
      case 'betting':
        return tr('i_betting', { count: d.count, since: dateFmt(d.since), value: money(d.total) });
      case 'recurring_mismatch':
        return tr('i_recurring_mismatch', { count: d.count });
      case 'spending_more_than_income':
        return tr('i_spending_more_than_income', { expense: money(d.avgExpense), income: money(d.avgIncome) });
      case 'recategorize':
        return tr('i_recategorize', { count: d.count });
      default:
        return '';
    }
  };

  const action = (i: Insight) => {
    switch (i.kind) {
      case 'overdue_bills':
      case 'negative_balance':
        return { label: tr('review'), onClick: () => document.getElementById('health-timeline')?.scrollIntoView({ behavior: 'smooth' }) };
      case 'category_pace':
      case 'budget_projection':
      case 'spending_more_than_income':
        return { label: tr('openPlan'), onClick: () => navigate('/app/plan') };
      case 'recategorize':
        return { label: tr('review'), onClick: () => setRecatOpen(true) };
      case 'recurring_mismatch':
        return { label: tr('review'), onClick: () => setShowRecurring((v) => !v) };
      default:
        return null;
    }
  };

  return (
    <Card padding="lg" className="mb-6 sm:mb-8">
      <SectionHeader title={tr('insightsTitle')} />
      {health.insights.length === 0 ? (
        <p className="text-sm text-content-tertiary">{tr('noInsights')}</p>
      ) : (
        <ul className="space-y-2">
          {health.insights.map((i) => {
            const s = severityStyle[i.severity];
            const Icon = s.icon;
            const act = action(i);
            return (
              <li key={i.id}>
                <div className={`flex items-start gap-3 rounded-xl px-3 py-2.5 ${s.bg}`}>
                  <Icon className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${s.className}`} aria-hidden="true" />
                  <p className={`flex-1 text-sm text-content ${isBlurred ? 'demo-blur' : ''}`}>{text(i)}</p>
                  {act && (
                    <button type="button" onClick={act.onClick} className="shrink-0 text-sm font-semibold text-brand hover:opacity-75">
                      {act.label}
                    </button>
                  )}
                </div>
                {i.kind === 'recurring_mismatch' && showRecurring && (
                  <ul className="mt-2 ms-8 space-y-2">
                    {health.recurringIssues.map((r) => (
                      <li key={r.recurringTransactionId} className="flex flex-wrap items-center gap-2 text-sm">
                        <Repeat className="h-4 w-4 text-content-tertiary" aria-hidden="true" />
                        <span className="font-medium text-content">{r.description || label(r.categoryName)}</span>
                        <span className="text-content-tertiary">
                          {[
                            r.neverConfirmed ? (r.excludedFromProjection ? tr('recurringIssueNeverIncome') : tr('recurringIssueNever')) : null,
                            r.lateUnpaidCount ? tr('recurringIssueLate', { count: r.lateUnpaidCount }) : null,
                            r.realAmount ? tr('recurringIssueAmount', { real: money(r.realAmount), rule: money(r.ruleAmount) }) : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        {r.realAmount && (
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={updateRule.isPending}
                            onClick={async () => {
                              await updateRule.mutateAsync({ id: r.recurringTransactionId, amount: r.realAmount! } as any);
                              success('✓');
                            }}
                          >
                            {tr('updateTo', { value: money(r.realAmount) })}
                          </Button>
                        )}
                      </li>
                    ))}
                    <li>
                      <button type="button" className="text-sm font-semibold text-brand" onClick={() => navigate('/app/recurring')}>
                        {tr('seeRecurring')}
                      </button>
                    </li>
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <RecategorizeModal isOpen={recatOpen} onClose={() => setRecatOpen(false)} householdId={householdId} customCategories={health.customCategories} />
    </Card>
  );
};
