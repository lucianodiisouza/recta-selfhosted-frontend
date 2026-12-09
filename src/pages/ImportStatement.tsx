import { useMemo, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileUp, Upload } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Badge, Button, Card, MoneyText, Select, type SelectOption } from '../components/ui';
import { useDefaultHousehold } from '../hooks/useDefaultHousehold';
import { useAccounts } from '../hooks/api/useAccounts';
import { useCategories } from '../hooks/api/useCategories';
import { useImportCommit, useImportPreview, type ImportPreviewRow } from '../hooks/api/useInsights';
import { useI18n } from '../context/I18nContext';
import { useDemoBlur } from '../context/DemoBlurContext';
import { useToastContext } from '../context/ToastContext';
import { CategoryType, getCategoriesByType, getCategoryDisplayName } from '../lib/enums';
import { useHealthStrings } from '../components/health/strings';
import { detectFormat, guessMapping, toLines, type ColumnMapping, type ParsedCsv } from '../utils/statementCsv';
import { readStatementFile, StatementFileError, STATEMENT_ACCEPT } from '../utils/statementFile';

type Row = ImportPreviewRow & { selected: boolean; categoryName: string; isInvoicePayment: boolean };

/** Bank statement import: file (OFX, CSV, Excel, QIF, CAMT, MT940) → preview (what is missing, suggested category) → confirm. */
const ImportStatement = () => {
  const { householdId } = useDefaultHousehold();
  const { tr, dateFmt } = useHealthStrings();
  const { t } = useI18n();
  const { isBlurred } = useDemoBlur();
  const { success, error: showError } = useToastContext();
  const [params] = useSearchParams();
  const { data: accountsData } = useAccounts({ householdId: householdId || undefined } as any);
  const { data: categories = [] } = useCategories({ householdId: householdId || undefined });
  const preview = useImportPreview();
  const commit = useImportCommit();

  const [accountId, setAccountId] = useState<string>(params.get('account') ?? '');
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [format, setFormat] = useState<string>('');
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  /** Structured formats (OFX, QIF…) carry their own columns: no mapping to choose. */
  const [fixedColumns, setFixedColumns] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [progress, setProgress] = useState(0);

  const accounts = useMemo(() => {
    const list = Array.isArray(accountsData) ? accountsData : (accountsData as any)?.accounts ?? [];
    return (list as Array<{ id: string; name: string; type: string; isActive?: boolean }>).filter((a) => a.isActive !== false && a.type !== 'INVESTMENT');
  }, [accountsData]);

  const custom = categories.filter((c) => !c.isSystem);
  const categoryOptions = (type: 'INCOME' | 'EXPENSE'): SelectOption[] => [
    ...getCategoriesByType(type === 'INCOME' ? CategoryType.INCOME : CategoryType.EXPENSE).map((c) => ({
      value: c as string,
      label: getCategoryDisplayName(c, t as unknown as Record<string, string>),
    })),
    ...custom.filter((c) => c.type === type).map((c) => ({ value: `CUSTOM:${c.id}`, label: c.name })),
  ];
  const label = (name: string) =>
    getCategoryDisplayName(name, t as unknown as Record<string, string>, custom.map((c) => ({ id: c.id, name: c.name })));

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setRows([]);
    if (!file) return;
    try {
      const loaded = await readStatementFile(file);
      const parsed = loaded.csv;
      if (parsed.headers.length < 2 || parsed.rows.length === 0) throw new StatementFileError('empty');
      const known = loaded.mapping ? null : detectFormat(parsed.headers);
      setCsv(parsed);
      setFixedColumns(loaded.mapping !== null);
      setFormat(known?.name ?? loaded.format);
      setMapping(loaded.mapping ?? known?.mapping ?? guessMapping(parsed.headers, parsed.rows));
    } catch (err) {
      setCsv(null);
      const reason = err instanceof StatementFileError ? err.reason : 'unknown';
      showError(tr(reason === 'legacyXls' ? 'legacyXlsError' : reason === 'pdf' ? 'pdfError' : 'parseError'));
    } finally {
      e.target.value = '';
    }
  };

  const check = async () => {
    if (!csv || !mapping || !accountId || !householdId) return;
    const lines = toLines(csv, mapping, accountId);
    if (lines.length === 0) {
      showError(tr('noRows'));
      return;
    }
    const byId = new Map(lines.map((l) => [l.externalId, l]));
    try {
      const res = await preview.mutateAsync({
        householdId,
        accountId,
        rows: lines.map(({ externalId, date, amount, description }) => ({ externalId, date, amount, description })),
      });
      setRows(
        res.rows.map((r) => {
          const isInvoicePayment = byId.get(r.externalId)?.isInvoicePayment ?? false;
          return { ...r, isInvoicePayment, categoryName: r.suggestedCategory, selected: r.status === 'new' && !isInvoicePayment };
        })
      );
    } catch (err: any) {
      showError(err?.message || 'Erro');
    }
  };

  const selected = rows.filter((r) => r.selected);
  const summary = useMemo(
    () => ({ total: rows.length, duplicates: rows.filter((r) => r.status === 'duplicate').length, new: rows.filter((r) => r.status === 'new').length }),
    [rows]
  );

  const doImport = async () => {
    if (!householdId || selected.length === 0) return;
    try {
      const res = await commit.mutateAsync({
        householdId,
        onProgress: setProgress,
        rows: selected.map((r) => ({
          accountId,
          categoryName: r.categoryName,
          amount: Math.abs(r.amount),
          date: r.date,
          description: r.description?.slice(0, 255),
          paid: true,
          clientId: r.clientId,
        })),
      });
      success(tr('imported', { count: res.created }));
      setRows((prev) => prev.map((r) => (r.selected ? { ...r, status: 'duplicate', selected: false } : r)));
    } catch (err: any) {
      showError(err?.message || 'Erro');
    } finally {
      setProgress(0);
    }
  };

  const columnOptions: SelectOption[] = (csv?.headers ?? []).map((h, i) => ({ value: String(i), label: h || `#${i + 1}` }));
  const setCol = (key: 'date' | 'amount' | 'description' | 'id' | 'debit', v: string) => setMapping((m) => (m ? { ...m, [key]: v === '' ? null : Number(v) } : m));

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title={tr('importTitle')} description={tr('importDescription')} />

      <Card padding="lg" className="mt-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-sm font-medium text-content">{tr('account')}</p>
            <Select
              value={accountId}
              onChange={(v: string) => {
                setAccountId(v);
                setRows([]);
              }}
              placeholder={tr('chooseAccount')}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-content">{tr('file')}</p>
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line px-3 text-sm text-content-secondary hover:bg-surface-sunken">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span className="truncate">{csv ? tr('detected', { format, count: csv.rows.length }) : tr('fileFormats')}</span>
              <input type="file" accept={STATEMENT_ACCEPT} className="sr-only" onChange={onFile} />
            </label>
          </div>
        </div>

        {csv && mapping && (
          <div className="mt-4">
            {!fixedColumns && (
              <>
                <p className="mb-2 text-sm font-medium text-content">{tr('columns')}</p>
                <div className="grid gap-3 sm:grid-cols-5">
                  {(['date', 'amount', 'debit', 'description', 'id'] as const).map((key) => (
                    <div key={key}>
                      <p className="mb-1 text-xs text-content-tertiary">
                        {tr(
                          key === 'date'
                            ? 'dateColumn'
                            : key === 'amount'
                              ? mapping.debit === null ? 'amountColumn' : 'creditColumn'
                              : key === 'debit'
                                ? 'debitColumn'
                                : key === 'description'
                                  ? 'descriptionColumn'
                                  : 'idColumn'
                        )}
                      </p>
                      <Select
                        size="sm"
                        value={mapping[key] === null ? '' : String(mapping[key])}
                        onChange={(v: string) => setCol(key, v)}
                        options={key === 'id' || key === 'debit' ? [{ value: '', label: '—' }, ...columnOptions] : columnOptions}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
            <label className={`${fixedColumns ? '' : 'mt-3 '}flex items-center gap-2 text-sm text-content`}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#5B3DF5]"
                checked={mapping.invertSign}
                onChange={(e) => setMapping({ ...mapping, invertSign: e.target.checked })}
              />
              {tr('invertSign')}
            </label>
            <div className="mt-4 flex justify-end">
              <Button icon={FileUp} onClick={check} disabled={!accountId} isLoading={preview.isPending}>
                {tr('check')}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {rows.length > 0 && (
        <Card padding="none" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="text-sm text-content-secondary">{tr('summary', summary)}</p>
            <div className="flex items-center gap-3">
              <button type="button" className="text-sm font-semibold text-brand" onClick={() => setRows((p) => p.map((r) => ({ ...r, selected: r.status === 'new' })))}>
                {tr('selectAll')}
              </button>
              <button type="button" className="text-sm font-semibold text-brand" onClick={() => setRows((p) => p.map((r) => ({ ...r, selected: false })))}>
                {tr('selectNone')}
              </button>
              <Button onClick={doImport} disabled={selected.length === 0} isLoading={commit.isPending}>
                {commit.isPending && progress ? `${progress}/${selected.length}` : tr('importN', { count: selected.length })}
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-start text-xs text-content-tertiary border-b border-line">
                  <th className="w-10 px-4 py-2" />
                  <th className="px-2 py-2 font-medium">{tr('date')}</th>
                  <th className="px-2 py-2 font-medium">{tr('description')}</th>
                  <th className="px-2 py-2 font-medium">{tr('category')}</th>
                  <th className="px-2 py-2 font-medium text-end">{tr('amount')}</th>
                  <th className="px-4 py-2 font-medium">{tr('status')}</th>
                </tr>
              </thead>
              <tbody className={isBlurred ? 'demo-blur' : ''}>
                {rows.map((r, i) => (
                  <tr key={r.externalId} className={`border-b border-line-subtle last:border-0 ${r.status === 'duplicate' ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#5B3DF5]"
                        aria-label={r.description}
                        checked={r.selected}
                        disabled={r.status === 'duplicate'}
                        onChange={(e) => setRows((p) => p.map((x, j) => (j === i ? { ...x, selected: e.target.checked } : x)))}
                      />
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap text-content-secondary">{dateFmt(r.date)}</td>
                    <td className="px-2 py-2 max-w-[22rem]">
                      <p className="truncate text-content" title={r.description}>{r.description || '—'}</p>
                      {r.status === 'duplicate' && r.matchedDescription && (
                        <p className="truncate text-xs text-content-tertiary">= {r.matchedDescription}</p>
                      )}
                    </td>
                    <td className="px-2 py-2 min-w-[12rem]">
                      {r.status === 'new' ? (
                        <Select
                          size="sm"
                          searchable
                          value={r.categoryName}
                          onChange={(v: string) => setRows((p) => p.map((x, j) => (j === i ? { ...x, categoryName: v } : x)))}
                          options={categoryOptions(r.type)}
                        />
                      ) : (
                        <span className="text-content-tertiary">{label(r.categoryName)}</span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-end">
                      <MoneyText value={r.amount} sign="always" tone="semantic" size="sm" />
                    </td>
                    <td className="px-4 py-2">
                      {r.status === 'duplicate' ? (
                        <Badge tone="neutral">{tr('alreadyInRecta')}</Badge>
                      ) : r.isInvoicePayment ? (
                        <Badge tone="warning">{tr('invoicePayment')}</Badge>
                      ) : (
                        <Badge tone="positive">{tr('newLine')}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};

export default ImportStatement;
