// LKR Denominations
export type DenominationKey =
  | 1 | 2 | 5 | 10
  | 20 | 50 | 100 | 500
  | 1000 | 2000 | 5000;

export const DENOMINATIONS: DenominationKey[] = [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1];
export const NOTES: DenominationKey[] = [5000, 2000, 1000, 500, 100, 50, 20];
export const COINS: DenominationKey[] = [10, 5, 2, 1];

/**
 * A pocket contains a positive integer count for each denomination.
 * Indexing with a plain `number` is allowed so that UI code can iterate freely.
 */
export type PocketInventory = Record<number, number>;

export const EMPTY_POCKET: PocketInventory = {
  5000: 0, 2000: 0, 1000: 0, 500: 0, 100: 0, 50: 0, 20: 0,
  10: 0, 5: 0, 2: 0, 1: 0
};

// Transaction Types
export type TransactionType = "INCOME" | "EXPENSE";
export type PaymentMethod = "CASH" | "BANK" | "CARD" | "ONLINE";

export const CATEGORIES = [
  "Badminton",
  "Outing",
  "Food",
  "Transport",
  "Bills",
  "Gifts",
  "Personal",
  "Friend Repayment",
  "Loan Given",
  "Loan Received",
  "Loan Repaid",
  "Loan Repayment",
  "Other"
] as const;

export type Category = typeof CATEGORIES[number];

// Debt/Loan types
export type LoanDirection = "given" | "received"; // given = you lent money, received = you borrowed

export interface Loan {
  id: string;
  friendId: string;
  direction: LoanDirection;
  amount: number;
  repaidAmount: number;
  date: string; // ISO string
  occasionId?: string; // Optional link to occasion
  note: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  syncedAt?: number;
}

export interface Transaction {
  id: string;
  date: string; // ISO string
  type: TransactionType;
  amount: number;
  category: Category;
  paymentMethod: PaymentMethod;
  friendId?: string;
  occasionId?: string;
  note: string;
  denominations?: PocketInventory;
  syncedAt?: number;
  deletedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Friend {
  id: string;
  name: string;
  phone?: string;
  avatarUrl?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  syncedAt?: number;
}

export interface Occasion {
  id: string;
  title: string;
  date: string; // ISO string
  memberIds: string[]; // Friend IDs
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  syncedAt?: number;
}

export interface OccasionExpense {
  id: string;
  occasionId: string;
  paidBy: string; // Friend ID or "USER"
  amount: number;
  splitAmong: string[]; // Friend IDs
  description: string;
  date: string; // ISO string
  syncedAt?: number;
  deletedAt?: number;
  createdAt: number;
  updatedAt: number;
  customSplits?: Record<string, number>; // friendId -> amount (for custom splits)
}

export interface Prepayment {
  id: string;
  occasionId: string;
  friendId: string;
  amount: number;
  date: string; // ISO string
  note: string;
  syncedAt?: number;
  deletedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Settings {
  key: string;
  value: string;
  updatedAt: number;
}

// Sync Types
export type SyncAction = "CREATE" | "UPDATE" | "DELETE";

export type SyncEntity =
  | "transactions"
  | "friends"
  | "occasions"
  | "occasionExpenses"
  | "prepayments"
  | "assets"
  | "pocketInventory"
  | "settings";

export interface SyncQueueItem {
  id?: number;
  entity: SyncEntity;
  entityId: string;
  action: SyncAction;
  payload: Record<string, unknown>;
  retries: number;
  createdAt: number;
}

export interface SyncConflict {
  id?: number;
  entity: string;
  entityId: string;
  localVersion: Record<string, unknown>;
  remoteVersion: Record<string, unknown>;
  resolvedAt?: number;
  createdAt: number;
}

// Net Balance for Split
export interface FriendBalance {
  friendId: string;
  friendName: string;
  totalOwed: number; // Positive = they owe you, Negative = you owe them
  occasions: OccasionBalance[];
}

export interface OccasionBalance {
  occasionId: string;
  occasionTitle: string;
  balance: number; // Positive = they owe you for this occasion
  expenses: OccasionExpense[];
  prepayments: Prepayment[];
}

export interface Settlement {
  from: string; // Friend ID who pays ("USER" for you)
  to: string;   // Friend ID who receives ("USER" for you)
  amount: number;
}

// Google Sheets
export interface SheetConfig {
  spreadsheetId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  lastFullSync: number;
  schemaVersion: number;
}

// UI State
export type ViewMode = "dashboard" | "pocket" | "split" | "analytics" | "financial-overview" | "settings";

export interface Toast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
  duration?: number;
}

// Denomination Calculation
export interface DenominationBreakdown {
  denominations: PocketInventory;
  total: number;
  remainder: number;
}

export interface OptimalPaymentResult {
  give: PocketInventory;
  receive: PocketInventory;
  netGiven: number;
  canPayExact: boolean;
}

// Asset Types (Feature 2)
export type AssetType = "bank" | "investment" | "property" | "vehicle" | "gold" | "crypto" | "other";

export const ASSET_TYPES: { value: AssetType; label: string; icon: string }[] = [
  { value: "bank", label: "Bank Account", icon: "🏦" },
  { value: "investment", label: "Investment", icon: "📈" },
  { value: "property", label: "Property", icon: "🏠" },
  { value: "vehicle", label: "Vehicle", icon: "🚗" },
  { value: "gold", label: "Gold/Precious Metals", icon: "🥇" },
  { value: "crypto", label: "Cryptocurrency", icon: "₿" },
  { value: "other", label: "Other", icon: "📦" }
];

export interface Asset {
  id: string;
  name: string;
  type: AssetType;
  value: number;
  institution?: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
  syncedAt?: number;
}
