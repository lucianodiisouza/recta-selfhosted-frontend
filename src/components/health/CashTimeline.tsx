import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, MoneyText, SectionHeader } from '../ui';
import { useCurrency } from '../../context/CurrencyContext';
import { useDemoBlur } from '../../context/DemoBlurContext';
import { useToastContext } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/format';
import { useUpdateTransaction } from '../../hooks/api/useTransactions';
import type { CashEvent, FinancialHealth } from '../../hooks/api/useInsights';
import { useHealthStrings } from './strings';
import { useCategoryLabel } from './useCategoryLabel';

const VISIBLE = 8;

/** Projected balance until the end of the period, plus the list of what is due and coming in. */
export const CashTimeline = ({ health }: { health: FinancialHealth }) => {
  const { tr, dateFmt, weekdayFmt } = useHealthStrings();
  const { baseCurrency } = useCurrency();
  const { isBlurred } = useDemoBlur();
  const { error: showError } = useToastContext();
  const label = useCategoryLabel(health.customCategories);
  const update = useUpdateTransaction();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const chart = useMemo(
    () => health.projection.timeline.map((d) => ({ date: d.date, label: dateFmt(d.date), balance: d.balance })),
    [health.projection.timeline, dateFmt]
  );
  const events = useMemo(() => health.projection.timeline.flatMap((d) => d.events), [health.projection.timeline]);
  const shown = expanded ? events : events.slice(0, VISIBLE);
  const minBalance = Math.min(0, ...chart.map((d) => d.balance));
  const maxBalance = Math.max(0, ...chart.map((d) => d.balance));
  // Gradient split at zero: violet above, red below.
  const zeroOffset = maxBalance === minBalance ? 1 : maxBalance / (maxBalance - minBalance);

  const eventTitle = (e: CashEvent) => {
    if (e.kind === 'card_invoice') return tr('cardInvoice', { name: e.label });
    return e.label || label(e.categoryName);
  };

  const markDone = async (e: CashEvent) => {
    if (!e.transactionId) return;
    setBusy(e.transactionId);
    try {
      await update.mutateAsync({ id: e.transactionId, paid: true } as any);
    } catch {
      showError('Erro');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card padding="lg" className="mb-4 sm:mb-6" id="health-timeline">
      <SectionHeader title={tr('timelineTitle')} />
      <p className="-mt-2 mb-3 text-sm text-content-tertiary">{tr('timelineHint')}</p>

      <div className={isBlurred ? 'demo-blur' : ''}>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="healthStroke" x1="0" y1="0" x2="0" y2="1">
                <stop offset={zeroOffset} stopColor="#5B3DF5" />
                <stop offset={zeroOffset} stopColor="#E5484D" />
              </linearGradient>
              <linearGradient id="healthFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset={0} stopColor="#5B3DF5" stopOpacity={0.25} />
                <stop offset={zeroOffset} stopColor="#5B3DF5" stopOpacity={0.05} />
                <stop offset={zeroOffset} stopColor="#E5484D" stopOpacity={0.05} />
                <stop offset={1} stopColor="#E5484D" stopOpacity={0.25} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#E6E6EE" strokeOpacity={0.4} vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#6B6B78', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis
              tick={{ fill: '#6B6B78', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={64}
              tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(Math.round(v)))}
            />
            <ReferenceLine y={0} stroke="#E5484D" strokeDasharray="4 4" />
            <Tooltip
              formatter={(v: number) => formatCurrency(v, baseCurrency)}
              contentStyle={{ borderRadius: 12, border: '1px solid rgba(255,255,255,0.14)', backgroundColor: '#17171f', color: '#f5f5f7', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}
              labelStyle={{ color: '#f5f5f7', fontWeight: 600 }}
              itemStyle={{ color: '#f5f5f7' }}
              cursor={{ stroke: 'rgba(255,255,255,0.35)' }}
            />
            <Area type="stepAfter" dataKey="balance" stroke="url(#healthStroke)" strokeWidth={2.5} fill="url(#healthFill)" name={tr('balanceToday')} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <h3 className="mt-5 mb-2 text-sm font-semibold text-content">{tr('upcoming')}</h3>
      {events.length === 0 ? (
        <p className="text-sm text-content-tertiary">{tr('noEvents')}</p>
      ) : (
        <ul className="divide-y divide-line-subtle">
          {shown.map((e, i) => (
            <li key={`${e.transactionId ?? e.recurringTransactionId ?? e.label}-${e.dueDate}-${i}`} className="flex items-center gap-3 py-2.5">
              <div className="w-24 shrink-0 text-xs text-content-tertiary capitalize">{weekdayFmt(e.date)}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-content">{eventTitle(e)}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-content-tertiary">
                  {e.overdue && <Badge tone="negative">{tr('overdue')} · {tr('since', { date: dateFmt(e.dueDate) })}</Badge>}
                  {(e.kind === 'recurring_bill' || e.kind === 'recurring_income') && <Badge tone="neutral">{tr('recurring')}</Badge>}
                  {e.accountName && <span>{e.accountName}</span>}
                </div>
              </div>
              <MoneyText value={e.amount} sign="always" tone="semantic" size="sm" />
              {e.transactionId && (
                <Button size="sm" variant="ghost" isLoading={busy === e.transactionId} onClick={() => markDone(e)}>
                  {e.amount > 0 ? tr('markReceived') : tr('markPaid')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {events.length > VISIBLE && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-2 text-sm font-semibold text-brand hover:opacity-75">
          {expanded ? tr('showLess') : tr('showAll', { count: events.length })}
        </button>
      )}
    </Card>
  );
};
