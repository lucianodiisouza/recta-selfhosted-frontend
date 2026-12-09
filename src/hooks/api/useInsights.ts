import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';

export type CashEventKind = 'bill' | 'income' | 'card_invoice' | 'recurring_bill' | 'recurring_income';

export interface CashEvent {
  date: string;
  dueDate: string;
  amount: number;
  kind: CashEventKind;
  label: string;
  overdue: boolean;
  transactionId?: string;
  recurringTransactionId?: string;
  accountId?: string;
  accountName?: string | null;
  categoryName?: string | null;
}

export interface TimelineDay {
  date: string;
  balance: number;
  inflow: number;
  outflow: number;
  events: CashEvent[];
}

export interface CustomCategoryRef {
  id: string;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  color: string | null;
  categoryName: string;
}

export type SpendingKind = 'fixed' | 'essential' | 'lifestyle';

export interface CategoryPace {
  categoryName: string;
  kind: SpendingKind;
  spent: number;
  average: number;
  projected: number;
  budget: number | null;
  vsAveragePct: number | null;
}

export type InsightKind =
  | 'negative_balance'
  | 'overdue_bills'
  | 'category_pace'
  | 'budget_projection'
  | 'unusual_purchases'
  | 'small_purchases'
  | 'betting'
  | 'recurring_mismatch'
  | 'spending_more_than_income'
  | 'recategorize';

export interface Insight {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  kind: InsightKind;
  data: Record<string, any>;
}

export interface RecurringIssue {
  recurringTransactionId: string;
  description: string | null;
  categoryName: string;
  ruleAmount: number;
  realAmount: number | null;
  lateUnpaidCount: number;
  lateUnpaidIds: string[];
  neverConfirmed: boolean;
  excludedFromProjection: boolean;
}

export interface FinancialHealth {
  today: string;
  horizonEnd: string;
  accounts: Array<{ id: string; name: string; type: string; balance: number }>;
  projection: {
    startBalance: number;
    timeline: TimelineDay[];
    expectedIncome: number;
    committed: number;
    endBalance: number;
    lowest: { date: string; balance: number };
    freeToSpend: number;
    daysLeft: number;
    perDay: number;
    perWeek: number;
    firstNegativeDay: string | null;
    afterNextIncome: { date: string; freeToSpend: number; daysLeft: number; perDay: number } | null;
  };
  overdueIncome: CashEvent[];
  dataQuality: {
    lastActivity: string | null;
    daysSinceLastActivity: number | null;
    staleAccounts: Array<{ accountId: string; name: string; type: string; lastTransactionDate: string | null; daysSince: number | null }>;
    reliable: boolean;
  };
  months: Array<{ month: string; income: number; expense: number; result: number; partial: boolean }>;
  averages: { income: number; expense: number; savingsRate: number | null };
  categoryPace: CategoryPace[];
  insights: Insight[];
  recurringIssues: RecurringIssue[];
  customCategories: CustomCategoryRef[];
}

export interface PlanCategory {
  categoryName: string;
  kind: SpendingKind;
  average: number;
  monthlyTotals: number[];
  suggested: number;
  basis: 'average' | 'recurring' | 'reduce' | 'fit_income';
  currentBudget: number | null;
}

export interface MonthPlan {
  month: string;
  historyMonths: string[];
  income: { byMonth: number[]; average: number; recurring: number; planned: number; lowest: number };
  categories: PlanCategory[];
  /** Categories taken out of the plan: no suggestion, no pace alerts (still real spending). */
  excludedCategories?: Array<{ categoryName: string; average: number }>;
  totals: { suggested: number; currentBudgets: number; averageSpending: number; savings: number; gap: number };
  debts: {
    overdue: Array<{ label: string; amount: number; dueDate: string; kind: CashEventKind; transactionId: string | null; accountName: string | null }>;
    total: number;
    monthlyPayment: number;
    months: number;
  };
  customCategories: CustomCategoryRef[];
}

export interface RecategorizeSuggestion {
  transactionId: string;
  date: string;
  description: string | null;
  amount: number;
  type: 'INCOME' | 'EXPENSE';
  from: string;
  suggested: string;
  source: 'history' | 'keyword';
}

export interface ImportPreviewRow {
  externalId: string;
  date: string;
  amount: number;
  description?: string;
  clientId: string;
  status: 'duplicate' | 'new';
  matchedTransactionId: string | null;
  matchedDescription: string | null;
  type: 'INCOME' | 'EXPENSE';
  suggestedCategory: string;
  categorySource: 'history' | 'keyword' | 'default';
  paid: boolean;
  isCard: boolean;
}

/**
 * Everything that changes when money moves. Insight queries live under ['dashboard', ...], so the
 * existing transaction mutations (which invalidate ['dashboard']) refresh them too.
 */
const invalidateMoney = (queryClient: ReturnType<typeof useQueryClient>) => {
  for (const key of [['transactions'], ['dashboard'], ['budgets'], ['accounts'], ['recurring-transactions']]) {
    queryClient.invalidateQueries({ queryKey: key });
  }
};

export function useFinancialHealth(householdId: string | null | undefined) {
  const { currentUser } = useAuth();
  return useQuery({
    queryKey: ['dashboard', 'insights', 'health', householdId],
    queryFn: async () => (await apiClient.get<FinancialHealth>('/insights/health', { householdId })).data!,
    enabled: !!currentUser && !!householdId,
    staleTime: 60_000,
  });
}

export function useMonthPlan(householdId: string | null | undefined, month: string) {
  const { currentUser } = useAuth();
  return useQuery({
    queryKey: ['dashboard', 'insights', 'plan', householdId, month],
    queryFn: async () => (await apiClient.get<MonthPlan>('/insights/plan', { householdId, month })).data!,
    enabled: !!currentUser && !!householdId,
  });
}

export function useApplyPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { householdId: string; month: string; budgets: Array<{ categoryName: string; monthlyLimit: number }> }) =>
      (await apiClient.post<{ saved: number }>('/insights/plan/apply', body)).data!,
    onSuccess: () => invalidateMoney(queryClient),
  });
}

/** Takes a category out of the month plan (and its pace alerts) or puts it back. */
export function useSetPlanExclusion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { householdId: string; categoryName: string; excluded: boolean }) =>
      (await apiClient.put<{ excludedCategories: string[] }>('/insights/plan/excluded', body)).data!,
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useRecategorizeSuggestions(householdId: string | null | undefined, enabled = true) {
  const { currentUser } = useAuth();
  return useQuery({
    queryKey: ['dashboard', 'insights', 'recategorize', householdId],
    queryFn: async () => (await apiClient.get<RecategorizeSuggestion[]>('/insights/recategorize', { householdId })).data!,
    enabled: !!currentUser && !!householdId && enabled,
  });
}

/** PATCHes one transaction at a time (the API has no bulk update), in order. */
export function useBulkUpdateTransactions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: Array<{ id: string } & Record<string, unknown>>) => {
      let updated = 0;
      const failed: string[] = [];
      for (const { id, ...body } of updates) {
        try {
          await apiClient.patch(`/transactions/${id}`, body);
          updated++;
        } catch {
          failed.push(id);
        }
      }
      return { updated, failed };
    },
    onSuccess: () => invalidateMoney(queryClient),
  });
}

export function useImportPreview() {
  return useMutation({
    mutationFn: async (body: {
      householdId: string;
      accountId: string;
      rows: Array<{ externalId: string; date: string; amount: number; description?: string }>;
    }) => (await apiClient.post<{ rows: ImportPreviewRow[]; summary: { total: number; duplicates: number; new: number } }>('/insights/import/preview', body)).data!,
  });
}

/** Creates the chosen statement lines in chunks of 100; clientId makes a retry skip what was created. */
export function useImportCommit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      householdId,
      rows,
      onProgress,
    }: {
      householdId: string;
      rows: Array<{ accountId: string; categoryName: string; amount: number; date: string; description?: string; paid: boolean; clientId: string }>;
      onProgress?: (done: number) => void;
    }) => {
      let created = 0;
      let replayed = 0;
      for (let i = 0; i < rows.length; i += 100) {
        const res = await apiClient.post<{ count: number; replayed?: number }>('/transactions/batch', { householdId, transactions: rows.slice(i, i + 100) });
        created += res.data?.count ?? 0;
        replayed += res.data?.replayed ?? 0;
        onProgress?.(Math.min(rows.length, i + 100));
      }
      return { created, replayed };
    },
    onSuccess: () => invalidateMoney(queryClient),
  });
}
