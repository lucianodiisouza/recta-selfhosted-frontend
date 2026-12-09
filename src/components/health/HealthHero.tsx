import { AlertTriangle, CalendarClock } from 'lucide-react';
import { BrandCard, MoneyText } from '../ui';
import { useCurrency } from '../../context/CurrencyContext';
import { useDemoBlur } from '../../context/DemoBlurContext';
import { formatCurrency } from '../../utils/format';
import type { FinancialHealth } from '../../hooks/api/useInsights';
import { useHealthStrings } from './strings';

/**
 * The one number that answers "how am I doing": what can be spent from today without the
 * projected balance going below zero before the end of the period.
 */
export const HealthHero = ({ health }: { health: FinancialHealth }) => {
  const { tr, dateFmt, monthFmt } = useHealthStrings();
  const { baseCurrency } = useCurrency();
  const { isBlurred } = useDemoBlur();
  const p = health.projection;
  const money = (v: number) => formatCurrency(v, baseCurrency);
  const blur = isBlurred ? 'demo-blur' : '';

  return (
    <BrandCard className="mb-4 sm:mb-6">
      <p className="text-sm font-medium text-white/80">{tr('healthTitle')}</p>

      {p.freeToSpend > 0 ? (
        <>
          <p className="mt-3 text-sm text-white/80">
            {tr('freeToSpend')} {tr('until', { date: dateFmt(health.horizonEnd) })}
          </p>
          <MoneyText value={p.freeToSpend} size="display" animate className="text-white" />
          <p className={`mt-1 text-sm text-white/85 ${blur}`}>
            {tr('perDay', { value: money(p.perDay) })} · {tr('perWeek', { value: money(p.perWeek) })}
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-2xl sm:text-3xl font-bold font-rounded">
            {p.afterNextIncome ? tr('nothingFreeToday') : tr('monthEndsNegative')}
          </p>
          <p className="mt-1 text-sm text-white/85 max-w-xl">{tr('nothingFreeTodayWhy')}</p>
          {p.afterNextIncome && (
            <div className={`mt-3 inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm ${blur}`}>
              <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>{tr('fromDate', { date: dateFmt(p.afterNextIncome.date) })}:</strong>{' '}
                {tr('afterIncome', {
                  value: money(p.afterNextIncome.freeToSpend),
                  end: dateFmt(health.horizonEnd),
                  perDay: money(p.afterNextIncome.perDay),
                })}
              </span>
            </div>
          )}
        </>
      )}

      <dl className={`mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm ${blur}`}>
        {[
          { label: tr('balanceToday'), value: p.startBalance },
          { label: tr('toReceive'), value: p.expectedIncome, sign: '+' },
          { label: tr('toPay'), value: -p.committed },
          { label: tr('endOfPeriod', { month: monthFmt(health.horizonEnd.slice(0, 7)).split(' ')[0]! }), value: p.endBalance },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-white/10 px-3 py-2">
            <dt className="text-white/75 text-xs">{item.label}</dt>
            <dd className="font-rounded font-semibold tabular-nums">
              <bdi dir="ltr">
                {item.sign && item.value > 0 ? '+' : ''}
                {money(item.value)}
              </bdi>
            </dd>
          </div>
        ))}
      </dl>

      {p.firstNegativeDay && (
        <p className={`mt-3 flex items-center gap-2 text-sm text-white ${blur}`}>
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {tr('negativeOn', { date: dateFmt(p.firstNegativeDay), value: money(p.lowest.balance) })}
        </p>
      )}
    </BrandCard>
  );
};
