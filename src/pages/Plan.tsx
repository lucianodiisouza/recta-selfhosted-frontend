import { useEffect, useMemo, useState } from 'react';
import { format, addMonths, startOfMonth } from 'date-fns';
import { Save } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Badge, Button, Card, MoneyText, SectionHeader, SegmentedControl, Skeleton, type Tone } from '../components/ui';
import { useDefaultHousehold } from '../hooks/useDefaultHousehold';
import { useApplyPlan, useMonthPlan, useSetPlanExclusion, type SpendingKind } from '../hooks/api/useInsights';
import { useCurrency } from '../context/CurrencyContext';
import { useDemoBlur } from '../context/DemoBlurContext';
import { useToastContext } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';
import { useHealthStrings } from '../components/health/strings';
import { useCategoryLabel } from '../components/health/useCategoryLabel';

const kindTone: Record<SpendingKind, Tone> = { fixed: 'info', essential: 'brand', lifestyle: 'warning' };

/** Realistic month plan: budgets suggested from what was really spent, editable, saved as budgets. */
const Plan = () => {
  const { householdId } = useDefaultHousehold();
  const { tr, monthFmt, dateFmt } = useHealthStrings();
  const { baseCurrency } = useCurrency();
  const { isBlurred } = useDemoBlur();
  const { success, error: showError } = useToastContext();
  const thisMonth = format(startOfMonth(new Date()), 'yyyy-MM');
  const nextMonth = format(addMonths(startOfMonth(new Date()), 1), 'yyyy-MM');
  const [month, setMonth] = useState(new Date().getDate() >= 20 ? nextMonth : thisMonth);
  const { data: plan, isLoading } = useMonthPlan(householdId, month);
  const apply = useApplyPlan();
  const exclusion = useSetPlanExclusion();
  const label = useCategoryLabel(plan?.customCategories);
  const [values, setValues] = useState<Record<string, number>>({});
  const money = (v: number) => formatCurrency(v, baseCurrency);

  // Keeps what was already typed when the plan reloads (e.g. after taking a category out).
  useEffect(() => {
    if (plan) setValues((prev) => Object.fromEntries(plan.categories.map((c) => [c.categoryName, prev[c.categoryName] ?? c.suggested])));
  }, [plan]);

  const total = useMemo(() => Object.values(values).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0), [values]);
  const leftover = (plan?.income.planned ?? 0) - total;
  // Late bills: 70% of what the plan leaves over each month, at least 1/12 of the debt.
  const debtTotal = plan?.debts.total ?? 0;
  const debtMonthly = debtTotal > 0 ? Math.min(debtTotal, Math.max(leftover * 0.7, debtTotal / 12)) : 0;

  const save = async () => {
    if (!householdId || !plan) return;
    // Every category goes: a zero removes that month's budget.
    const budgets = plan.categories.map((c) => {
      const v = values[c.categoryName];
      return { categoryName: c.categoryName, monthlyLimit: Number.isFinite(v) && v > 0 ? v : 0 };
    });
    try {
      await apply.mutateAsync({ householdId, month, budgets });
      success(tr('planSaved', { month: monthFmt(month), count: budgets.filter((b) => b.monthlyLimit > 0).length }));
    } catch (e: any) {
      showError(e?.message || 'Erro');
    }
  };

  const setExcluded = async (categoryName: string, excluded: boolean) => {
    if (!householdId) return;
    try {
      await exclusion.mutateAsync({ householdId, categoryName, excluded });
      success(tr(excluded ? 'excludedDone' : 'includedDone', { name: label(categoryName) }));
    } catch (e: any) {
      showError(e?.message || 'Erro');
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader title={tr('planTitle')} description={tr('planDescription')}>
        <SegmentedControl
          label={tr('planTitle')}
          value={month}
          onChange={(v: string) => setMonth(v)}
          options={[
            { value: thisMonth, label: tr('thisMonth') },
            { value: nextMonth, label: tr('nextMonth') },
          ]}
        />
      </PageHeader>

      {isLoading || !plan ? (
        <div className="space-y-4 mt-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : (
        <div className="mt-4 space-y-6">
          <div className={`grid gap-3 sm:grid-cols-3 ${isBlurred ? 'demo-blur' : ''}`}>
            <Card>
              <p className="text-xs text-content-tertiary">{tr('plannedIncome')}</p>
              <MoneyText value={plan.income.planned} size="xl" />
              <p className="mt-1 text-xs text-content-tertiary">
                {tr('plannedIncomeHint', { lowest: money(plan.income.lowest), recurring: money(plan.income.recurring) })}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-content-tertiary">{tr('suggestedTotal')}</p>
              <MoneyText value={total} size="xl" />
              <p className="mt-1 text-xs text-content-tertiary">{tr('suggestedTotalHint', { value: money(plan.totals.averageSpending) })}</p>
            </Card>
            <Card>
              <p className="text-xs text-content-tertiary">{tr('leftover')}</p>
              <MoneyText value={leftover} size="xl" tone="semantic" />
              {leftover < 0 && <p className="mt-1 text-xs text-negative">{tr('leftoverNegative', { value: money(-leftover) })}</p>}
            </Card>
          </div>

          <Card padding="none">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-start text-xs text-content-tertiary border-b border-line">
                    <th className="px-4 py-3 font-medium">{tr('category')}</th>
                    <th className="px-2 py-3 font-medium">{tr('kind')}</th>
                    <th className="px-2 py-3 font-medium text-end">{tr('average3m')}</th>
                    <th className="px-2 py-3 font-medium text-end">{tr('currentBudget')}</th>
                    <th className="px-4 py-3 font-medium text-end">{tr('suggested')}</th>
                  </tr>
                </thead>
                <tbody className={isBlurred ? 'demo-blur' : ''}>
                  {plan.categories.map((c) => (
                    <tr key={c.categoryName} className="border-b border-line-subtle last:border-0">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-content">{label(c.categoryName)}</p>
                        <p className="text-xs text-content-tertiary">
                          {c.monthlyTotals.map((v) => money(v)).join(' · ')}
                        </p>
                      </td>
                      <td className="px-2 py-2.5">
                        <Badge tone={kindTone[c.kind]}>{tr(`kind_${c.kind}` as const)}</Badge>
                      </td>
                      <td className="px-2 py-2.5 text-end tabular-nums">{money(c.average)}</td>
                      <td className="px-2 py-2.5 text-end tabular-nums text-content-secondary">{c.currentBudget !== null ? money(c.currentBudget) : '—'}</td>
                      <td className="px-4 py-2.5 text-end">
                        <input
                          type="number"
                          min={0}
                          step={50}
                          inputMode="decimal"
                          aria-label={`${tr('suggested')} ${label(c.categoryName)}`}
                          value={values[c.categoryName] ?? 0}
                          onChange={(e) => setValues((v) => ({ ...v, [c.categoryName]: Number(e.target.value) }))}
                          className="w-28 rounded-lg border border-line bg-surface-elevated px-2 py-1.5 text-end tabular-nums text-content focus:outline-none focus:ring-2 focus:ring-brand/40"
                        />
                        <p className="mt-0.5 text-[11px] text-content-tertiary">{tr(`basis_${c.basis}` as const)}</p>
                        <button
                          type="button"
                          onClick={() => setExcluded(c.categoryName, true)}
                          disabled={exclusion.isPending}
                          className="mt-0.5 text-xs font-medium text-brand hover:underline disabled:opacity-50"
                        >
                          {tr('excludeFromPlan')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end border-t border-line px-4 py-3">
              <Button icon={Save} onClick={save} isLoading={apply.isPending}>
                {tr('savePlan', { month: monthFmt(month) })}
              </Button>
            </div>
          </Card>

          {(plan.excludedCategories?.length ?? 0) > 0 && (
            <Card padding="lg">
              <SectionHeader title={tr('excludedTitle')} />
              <p className="-mt-1 mb-2 text-sm text-content-secondary">{tr('excludedHint')}</p>
              <ul className={`divide-y divide-line-subtle ${isBlurred ? 'demo-blur' : ''}`}>
                {plan.excludedCategories!.map((c) => (
                  <li key={c.categoryName} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>
                      <span className="font-medium text-content-secondary">{label(c.categoryName)}</span>
                      <span className="ms-2 text-xs text-content-tertiary">{tr('averageValue', { value: money(c.average) })}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setExcluded(c.categoryName, false)}
                      disabled={exclusion.isPending}
                      className="text-xs font-medium text-brand hover:underline disabled:opacity-50"
                    >
                      {tr('includeInPlan')}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card padding="lg">
            <SectionHeader title={tr('debtsTitle')} />
            {plan.debts.total === 0 ? (
              <p className="text-sm text-content-tertiary">{tr('debtsNone')}</p>
            ) : (
              <div className={isBlurred ? 'demo-blur' : ''}>
                <ul className="divide-y divide-line-subtle">
                  {plan.debts.overdue.map((d, i) => (
                    <li key={`${d.transactionId ?? d.label}-${i}`} className="flex items-center justify-between py-2 text-sm">
                      <span className="text-content">
                        {d.kind === 'card_invoice' ? tr('cardInvoice', { name: d.label }) : d.label}
                        <span className="ms-2 text-xs text-content-tertiary">{tr('since', { date: dateFmt(d.dueDate) })}</span>
                      </span>
                      <MoneyText value={-d.amount} tone="semantic" size="sm" />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-content">
                  <strong>{money(plan.debts.total)}</strong> ·{' '}
                  {leftover > 0
                    ? tr('debtsPlan', { value: money(debtMonthly), months: Math.ceil(debtTotal / debtMonthly) })
                    : tr('debtsNoRoom', { value: money(plan.debts.total) })}
                </p>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default Plan;
