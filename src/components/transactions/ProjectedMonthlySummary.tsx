import { useMemo } from 'react';
import { useI18n } from '../../context/I18nContext';
import { formatCurrency } from '../../utils/format';
import type { RecurringProjection } from '../../hooks/api/useRecurringTransactions';

interface ProjectedMonthlySummaryProps {
  /** The same filtered projections the list renders, so totals match the rows. */
  projections: RecurringProjection[];
  baseCurrency: string;
}

/** What recurring rules still expect to come in / go out per calendar month (fdbk #209). */
export const ProjectedMonthlySummary = ({ projections, baseCurrency }: ProjectedMonthlySummaryProps) => {
  const { t, locale } = useI18n();

  const months = useMemo(() => {
    const byMonth = new Map<string, { income: number; expense: number }>();
    for (const p of projections) {
      const key = p.date.slice(0, 7); // YYYY-MM
      const entry = byMonth.get(key) ?? { income: 0, expense: 0 };
      if (p.type === 'INCOME') entry.income += p.amount;
      else entry.expense += p.amount;
      byMonth.set(key, entry);
    }
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, totals]) => {
        const [year, month] = key.split('-').map(Number);
        const label = new Date(year, month - 1, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        return { key, label: label.charAt(0).toLocaleUpperCase(locale) + label.slice(1), ...totals };
      });
  }, [projections, locale]);

  if (months.length === 0) return null;

  return (
    <section className="mb-4 surface-card px-4 py-3" aria-label={t.expectedByMonth}>
      <h2 className="mb-2 text-[13px] font-semibold text-content-secondary">{t.expectedByMonth}</h2>
      <ul className="divide-y divide-line-subtle">
        {months.map((m) => (
          <li key={m.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
            <span className="text-content">{m.label}</span>
            <span className="flex items-center gap-4 tabular-nums">
              <span className="text-positive">
                <span className="me-1 text-xs text-content-tertiary">{t.expectedIn}</span>
                {formatCurrency(m.income, baseCurrency)}
              </span>
              <span className="text-negative">
                <span className="me-1 text-xs text-content-tertiary">{t.expectedOut}</span>
                {formatCurrency(m.expense, baseCurrency)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
