import { TransactionType } from '../lib/enums';

export interface TransactionSplit {
  userId: string;
  amount: number;
  accountId?: string; // Account to pay from (optional)
}

export interface Transaction {
  id?: string;
  userId?: string;
  description: string;
  amount: number;
  type: TransactionType;
  category?: string; // Display name (for lists). Optional for transfers.
  categoryName?: string; // Enum or "CUSTOM:uuid" for API and forms.
  date: Date;
  paid?: boolean; // Flag para indicar se a transação já foi paga/recebida
  accountId?: string;
  fromAccountId?: string; // Para transferências
  toAccountId?: string; // Para transferências
  relatedEntityId?: string; // Para alocações (ID do cartão de crédito)
  isSplit?: boolean; // Indica se a transação é dividida entre membros
  splits?: TransactionSplit[]; // Array de splits quando isSplit é true
  recurringTransactionId?: string;
  installmentId?: string;
  installmentNumber?: number;
  totalInstallments?: number;
  attachmentUrl?: string;
  notes?: string;
}

export interface Category {
  id?: string;
  userId?: string;
  name: string;
  description?: string;
}

export interface CategoryData {
  name: string;
  receita: number;
  despesa: number;
  total: number;
}

export interface MonthlyComparison {
  month: string;
  receita: number;
  despesa: number;
  saldo: number;
}

export interface Budget {
  id?: string;
  userId?: string;
  category: string;
  categoryName?: string; // Enum or "CUSTOM:uuid" for API and forms.
  amount: number;
  month: Date;
  type: TransactionType;
}

export interface RecurringTransaction {
  id?: string;
  userId?: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: string;
  categoryName?: string; // Enum or "CUSTOM:uuid" for API and forms.
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';
  startDate: Date;
  endDate?: Date;
  nextDueDate: Date;
  accountId?: string;
  isActive: boolean;
}

import { AccountType } from '../constants/accountTypes';

export interface Account {
  id?: string;
  userId?: string;
  name: string;
  type: AccountType;
  balance: number; // Legacy field - mantido para compatibilidade
  totalBalance?: number; // Saldo total (available + allocated)
  availableBalance?: number; // Saldo disponível para uso
  allocatedBalance?: number; // Saldo alocado como garantia
  color?: string;
  icon?: string;
  // Campos específicos para cartões de crédito
  creditLimit?: number; // Limite do cartão
  totalLimit?: number; // Limite total (creditLimit + allocatedBalance)
  availableLimit?: number; // Limite disponível (totalLimit - dívida atual - limitAdjustment)
  limitAdjustment?: number; // Ajuste manual do valor usado (só afeta o disponível)
  dueDay?: number; // Dia de vencimento da fatura (1-31)
  closingDay?: number; // Dia de fechamento da fatura (1-31)
  bestDayOffset?: number; // Dias antes do vencimento para o melhor dia de compra (1-30)
  linkedAccountId?: string; // ID da conta bancária vinculada (para herdar cor)
  excludeFromTotal?: boolean; // Saldo não entra no saldo total (ex.: reserva de emergência, fdbk #207)
  // Campos para contas compartilhadas
  isPersonal?: boolean; // true se for conta pessoal compartilhada
  accountOwnerId?: string | null; // ID do dono da conta (null para contas da household, userId para contas compartilhadas)
}

export interface SavingsGoal {
  id?: string;
  userId?: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: Date;
  accountId?: string;
}

export type AuthMode = 'local' | 'firebase';

/**
 * App-level user, independent of the auth provider. In Firebase mode `uid` is
 * the Firebase UID; in local mode it is the backend user id (the same id
 * household members carry in `userId`).
 */
export interface AppUser {
  uid: string;
  id: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  providerData: { providerId: string }[];
  householdId?: string;
}

export interface AuthContextType {
  currentUser: AppUser | null;
  authMode: AuthMode;
  /** From GET /auth/config; true when the backend does not report it. */
  registrationAllowed: boolean;
  requiresEmailVerification: boolean;
  signup: (email: string, password: string, referralCode?: string) => Promise<{ user: AppUser }>;
  login: (email: string, password: string) => Promise<{ user: AppUser }>;
  loginWithGoogle: (referralCode?: string) => Promise<{ user: AppUser }>;
  loginWithApple: (referralCode?: string) => Promise<{ user: AppUser }>;
  logout: () => Promise<void>;
}

/** Minimal custom category for display/color/icon resolution. */
export interface CustomCategoryInfo {
  id: string;
  name: string;
  type?: string;
  color?: string | null;
  icon?: string | null;
}

export interface TransactionsContextType {
  transactions: Transaction[];
  categories: Category[];
  /** Custom categories (isSystem=false) for resolution in getCategoryDisplayName, etc. */
  customCategories: CustomCategoryInfo[];
  budgets: Budget[];
  recurringTransactions: RecurringTransaction[];
  accounts: Account[];
  savingsGoals: SavingsGoal[];
  loading: boolean;
  addTransaction: (transaction: Omit<Transaction, 'id' | 'userId'>) => Promise<void>;
  updateTransaction: (id: string, transaction: Partial<Transaction>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  /** Deletes the installment purchase of this transaction in one request (fdbk #234). */
  deleteInstallments: (transactionId: string, scope: 'all' | 'subsequent') => Promise<void>;
  addCategory: (category: Omit<Category, 'id' | 'userId'>) => Promise<void>;
  updateCategory: (id: string, category: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  addBudget: (budget: Omit<Budget, 'id' | 'userId'>) => Promise<void>;
  updateBudget: (id: string, budget: Partial<Budget>) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  addRecurringTransaction: (recurring: Omit<RecurringTransaction, 'id' | 'userId'>) => Promise<string>;
  updateRecurringTransaction: (id: string, recurring: Partial<RecurringTransaction>) => Promise<void>;
  deleteRecurringTransaction: (id: string) => Promise<void>;
  addAccount: (account: Omit<Account, 'id' | 'userId'>) => Promise<void>;
  updateAccount: (id: string, account: Partial<Account>) => Promise<void>;
  deleteAccount: (id: string, deleteTransactions?: boolean) => Promise<void>;
  addSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'userId'>) => Promise<void>;
  updateSavingsGoal: (id: string, goal: Partial<SavingsGoal>) => Promise<void>;
  deleteSavingsGoal: (id: string) => Promise<void>;
  createInstallments: (transaction: Omit<Transaction, 'id' | 'userId'>, installments: number) => Promise<void>;
  createTransfer: (data: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    description?: string;
    date: Date;
    notes?: string;
  }) => Promise<void>;
  exportToCSV: (filters?: Record<string, unknown>) => Promise<void>;
  processRecurringTransactions: () => Promise<void>;
}

export type WidgetId = 
  | 'creditCards'
  | 'trends'
  | 'forecast'
  | 'savingsGoals'
  | 'projectedBalance'
  | 'balanceEvolution'
  | 'monthlyComparison'
  | 'insights'
  | 'budgetVsRealized'
  | 'fixedVsVariable'
  | 'dailyCashFlow'
  | 'spendingHeatmap';

export interface WidgetConfig {
  id: WidgetId;
  enabled: boolean;
  order: number;
}

export interface DashboardPreferences {
  widgets: WidgetConfig[];
  updatedAt?: Date;
}

