import { useEffect, useState } from 'react';
import { Tags } from 'lucide-react';
import { Badge, Button, Modal, MoneyText, Skeleton } from '../ui';
import { useToastContext } from '../../context/ToastContext';
import { useBulkUpdateTransactions, useRecategorizeSuggestions, type CustomCategoryRef } from '../../hooks/api/useInsights';
import { useHealthStrings } from './strings';
import { useCategoryLabel } from './useCategoryLabel';

const NO_SUGGESTIONS: never[] = [];

/** "Other" entries the history can categorise: review, untick, apply. */
export const RecategorizeModal = ({
  isOpen,
  onClose,
  householdId,
  customCategories,
}: {
  isOpen: boolean;
  onClose: () => void;
  householdId: string;
  customCategories: CustomCategoryRef[];
}) => {
  const { tr, dateFmt } = useHealthStrings();
  const label = useCategoryLabel(customCategories);
  const { success, error: showError } = useToastContext();
  // Stable fallback: a fresh `[]` per render would retrigger the effect below forever.
  const { data = NO_SUGGESTIONS, isLoading } = useRecategorizeSuggestions(householdId, isOpen);
  const bulk = useBulkUpdateTransactions();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    setSelected(new Set(data.map((s) => s.transactionId)));
  }, [data]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const apply = async () => {
    const updates = data.filter((s) => selected.has(s.transactionId)).map((s) => ({ id: s.transactionId, categoryName: s.suggested }));
    const result = await bulk.mutateAsync(updates);
    if (result.failed.length) showError(`${result.failed.length} ✕`);
    if (result.updated) success(`${result.updated} ✓`);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tr('recategorizeTitle')}
      description={tr('recategorizeHint')}
      icon={Tags}
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex gap-2 text-sm">
            <button type="button" className="text-brand font-semibold" onClick={() => setSelected(new Set(data.map((s) => s.transactionId)))}>
              {tr('selectAll')}
            </button>
            <button type="button" className="text-brand font-semibold" onClick={() => setSelected(new Set())}>
              {tr('selectNone')}
            </button>
          </div>
          <Button onClick={apply} disabled={selected.size === 0} isLoading={bulk.isPending}>
            {tr('apply', { count: selected.size })}
          </Button>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : (
        <ul className="max-h-[55vh] overflow-y-auto divide-y divide-line-subtle">
          {data.map((s) => (
            <li key={s.transactionId}>
              <label className="flex cursor-pointer items-center gap-3 py-2.5">
                <input type="checkbox" className="h-4 w-4 accent-[#5B3DF5]" checked={selected.has(s.transactionId)} onChange={() => toggle(s.transactionId)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-content">{s.description || '—'}</p>
                  <p className="text-xs text-content-tertiary">
                    {dateFmt(s.date)} · {label(s.from)} → <strong className="text-content">{label(s.suggested)}</strong>{' '}
                    <Badge tone="neutral">{s.source === 'history' ? tr('fromHistory') : tr('fromKeyword')}</Badge>
                  </p>
                </div>
                <MoneyText value={s.type === 'INCOME' ? s.amount : -s.amount} sign="always" tone="semantic" size="sm" />
              </label>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};
