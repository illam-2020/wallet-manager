import { gapi } from "gapi-script";
import type {
  Transaction,
  Friend,
  Occasion,
  OccasionExpense,
  Prepayment,
  PocketInventory,
  DenominationKey,
  Settings,
  Category,
  Asset
} from "../types";
import { DENOMINATIONS } from "./denomination";

const SCOPES = "https://www.googleapis.com/auth/spreadsheets";
const DISCOVERY_DOC = "https://sheets.googleapis.com/$discovery/rest?version=v4";

// Sheet tab names and headers
export const SHEET_TABS = {
  transactions: "Transactions",
  friends: "Friends",
  occasions: "Occasions",
  occasionExpenses: "OccasionExpenses",
  prepayments: "Prepayments",
  assets: "Assets",
  pocketInventory: "PocketInventory",
  settings: "Settings",
  syncLog: "SyncLog"
} as const;

export const SHEET_HEADERS: Record<string, string[]> = {
  [SHEET_TABS.transactions]: [
    "id", "date", "type", "amount", "category", "paymentMethod",
    "friendId", "occasionId", "note", "denominationsJson", "syncedAt", "deletedAt"
  ],
  [SHEET_TABS.friends]: [
    "id", "name", "phone", "avatarUrl", "createdAt", "deletedAt"
  ],
  [SHEET_TABS.occasions]: [
    "id", "title", "date", "memberIdsJson", "createdAt", "deletedAt"
  ],
  [SHEET_TABS.occasionExpenses]: [
    "id", "occasionId", "paidBy", "amount", "splitAmongJson", "description", "date", "syncedAt", "deletedAt"
  ],
  [SHEET_TABS.prepayments]: [
    "id", "occasionId", "friendId", "amount", "date", "note", "syncedAt", "deletedAt"
  ],
  [SHEET_TABS.assets]: [
    "id", "name", "type", "value", "institution", "note", "createdAt", "deletedAt"
  ],
  [SHEET_TABS.pocketInventory]: [
    "denomination", "count"
  ],
  [SHEET_TABS.settings]: [
    "key", "value"
  ],
  [SHEET_TABS.syncLog]: [
    "id", "entity", "entityId", "action", "timestamp", "status"
  ]
};

let isInitialized = false;
let currentAccessToken: string | null = null;

/**
 * Initialize Google API client
 */
export async function initGapi(clientId: string): Promise<void> {
  if (isInitialized) return;
  
  await new Promise<void>((resolve, reject) => {
    gapi.load("client:auth2", async () => {
      try {
        await gapi.client.init({
          apiKey: "", // Not needed for OAuth
          clientId,
          discoveryDocs: [DISCOVERY_DOC],
          scope: SCOPES
        });
        isInitialized = true;
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  });
}

/**
 * Sign in user and get tokens
 */
export async function signIn(): Promise<{ accessToken: string; refreshToken: string; expiresAt: number } | null> {
  if (!isInitialized) throw new Error("GAPI not initialized");
  
  const authInstance = gapi.auth2.getAuthInstance();
  if (!authInstance.isSignedIn.get()) {
    try {
      await authInstance.signIn();
    } catch (error) {
      console.error("Sign in failed:", error);
      return null;
    }
  }
  
  const user = authInstance.currentUser.get();
  const authResponse = user.getAuthResponse(true);
  
  currentAccessToken = authResponse.access_token;
  
  return {
    accessToken: authResponse.access_token,
    refreshToken: authResponse.refresh_token || "",
    expiresAt: Date.now() + (authResponse.expires_in * 1000)
  };
}

/**
 * Sign out user
 */
export async function signOut(): Promise<void> {
  if (!isInitialized) return;
  const authInstance = gapi.auth2.getAuthInstance();
  await authInstance.signOut();
  currentAccessToken = null;
}

/**
 * Check if user is signed in
 */
export function isSignedIn(): boolean {
  if (!isInitialized) return false;
  return gapi.auth2.getAuthInstance().isSignedIn.get();
}

/**
 * Get current access token
 */
export function getAccessToken(): string | null {
  return currentAccessToken;
}

/**
 * Create a new spreadsheet with all tabs and headers
 */
export async function createSpreadsheet(title: string = "LKR Wallet Manager"): Promise<string> {
  // Build sheets array separately to avoid nested parentheses parsing issues
  const sheets = Object.values(SHEET_TABS).map((tabName, index) => ({
    properties: {
      title: tabName,
      sheetId: index,
      gridProperties: { rowCount: 1000, columnCount: 20 }
    }
  }));

  const response = await gapi.client.sheets.spreadsheets.create({
    properties: { title },
    sheets
  });
  
  const spreadsheetId = response.result.spreadsheetId!;
  
  // Add headers to each sheet
  const requests = Object.entries(SHEET_HEADERS).map(([tabName, headers]) => ({
    updateCells: {
      rows: [{
        values: headers.map(h => ({ userEnteredValue: { stringValue: h } }))
      }],
      fields: "userEnteredValue",
      start: { sheetName: tabName, rowIndex: 0, columnIndex: 0 }
    }
  }));
  
  await gapi.client.sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requests
  });
  
  // Initialize pocket inventory with default denominations
  const pocketRows = DENOMINATIONS.map(d => ({
    values: [
      { userEnteredValue: { numberValue: d } },
      { userEnteredValue: { numberValue: 0 } }
    ]
  }));
  
  await gapi.client.sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${SHEET_TABS.pocketInventory}!A2`,
    valueInputOption: "USER_ENTERED",
    resource: { values: pocketRows.map(r => r.values.map(v => v.userEnteredValue.numberValue)) }
  });
  
  // Add data validation for enum columns
  await addDataValidations(spreadsheetId);
  
  return spreadsheetId;
}

/**
 * Add data validation rules to sheets
 */
async function addDataValidations(spreadsheetId: string): Promise<void> {
  const paymentMethods = ["CASH", "BANK", "CARD", "ONLINE"].map(v => ({ userEnteredValue: v }));
  const categories = ["Badminton", "Outing", "Food", "Transport", "Bills", "Gifts", "Personal", "Friend Repayment", "Other"].map(v => ({ userEnteredValue: v }));
  
  const requests = [
    // Transaction type validation
    {
      setDataValidation: {
        range: {
          sheetId: 0, // Transactions
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 2, // type column
          endColumnIndex: 3
        },
        rule: {
          condition: { type: "ONE_OF_LIST", values: [{ userEnteredValue: "INCOME" }, { userEnteredValue: "EXPENSE" }] },
          strict: true,
          showCustomUi: true
        }
      }
    },
    // Payment method validation
    {
      setDataValidation: {
        range: {
          sheetId: 0,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 5, // paymentMethod column
          endColumnIndex: 6
        },
        rule: {
          condition: { type: "ONE_OF_LIST", values: paymentMethods },
          strict: true,
          showCustomUi: true
        }
      }
    },
    // Category validation
    {
      setDataValidation: {
        range: {
          sheetId: 0,
          startRowIndex: 1,
          endRowIndex: 1000,
          startColumnIndex: 4, // category column
          endColumnIndex: 5
        },
        rule: {
          condition: { type: "ONE_OF_LIST", values: categories },
          strict: true,
          showCustomUi: true
        }
      }
    }
  ];
  
  await gapi.client.sheets.spreadsheets.batchUpdate({ spreadsheetId, requests });
}

/**
 * Convert entity to sheet row
 */
function transactionToRow(t: Transaction): (string | number)[] {
  return [
    t.id,
    t.date,
    t.type,
    t.amount,
    t.category,
    t.paymentMethod,
    t.friendId || "",
    t.occasionId || "",
    t.note,
    JSON.stringify(t.denominations || {}),
    t.syncedAt || 0,
    t.deletedAt || 0
  ];
}

function friendToRow(f: Friend): (string | number)[] {
  return [
    f.id,
    f.name,
    f.phone || "",
    f.avatarUrl || "",
    f.createdAt,
    f.deletedAt || 0
  ];
}

function occasionToRow(o: Occasion): (string | number)[] {
  return [
    o.id,
    o.title,
    o.date,
    JSON.stringify(o.memberIds),
    o.createdAt,
    o.deletedAt || 0
  ];
}

function occasionExpenseToRow(e: OccasionExpense): (string | number)[] {
  return [
    e.id,
    e.occasionId,
    e.paidBy,
    e.amount,
    JSON.stringify(e.splitAmong),
    e.description,
    e.date,
    e.syncedAt || 0,
    e.deletedAt || 0
  ];
}

function prepaymentToRow(p: Prepayment): (string | number)[] {
  return [
    p.id,
    p.occasionId,
    p.friendId,
    p.amount,
    p.date,
    p.note,
    p.syncedAt || 0,
    p.deletedAt || 0
  ];
}

function assetToRow(a: Asset): (string | number)[] {
  return [
    a.id,
    a.name,
    a.type,
    a.value,
    a.institution || "",
    a.note || "",
    a.createdAt,
    a.deletedAt || 0
  ];
}

function pocketToRows(pocket: PocketInventory): (string | number)[][] {
  return DENOMINATIONS.map(d => [d, pocket[d] || 0]);
}

function settingToRow(s: Settings): (string | number)[] {
  return [s.key, s.value];
}

/**
 * Batch write multiple entities to sheets
 */
export async function batchWriteToSheets(
  spreadsheetId: string,
  entities: {
    transactions?: Transaction[];
    friends?: Friend[];
    occasions?: Occasion[];
    occasionExpenses?: OccasionExpense[];
    prepayments?: Prepayment[];
    assets?: Asset[];
    pocketInventory?: PocketInventory;
    settings?: Settings[];
  }
): Promise<void> {
  const data: { range: string; values: (string | number)[][] }[] = [];
  
  if (entities.transactions?.length) {
    data.push({
      range: `${SHEET_TABS.transactions}!A2`,
      values: entities.transactions.map(transactionToRow)
    });
  }
  
  if (entities.friends?.length) {
    data.push({
      range: `${SHEET_TABS.friends}!A2`,
      values: entities.friends.map(friendToRow)
    });
  }
  
  if (entities.occasions?.length) {
    data.push({
      range: `${SHEET_TABS.occasions}!A2`,
      values: entities.occasions.map(occasionToRow)
    });
  }
  
  if (entities.occasionExpenses?.length) {
    data.push({
      range: `${SHEET_TABS.occasionExpenses}!A2`,
      values: entities.occasionExpenses.map(occasionExpenseToRow)
    });
  }
  
  if (entities.prepayments?.length) {
    data.push({
      range: `${SHEET_TABS.prepayments}!A2`,
      values: entities.prepayments.map(prepaymentToRow)
    });
  }
  
  if (entities.assets?.length) {
    data.push({
      range: `${SHEET_TABS.assets}!A2`,
      values: entities.assets.map(assetToRow)
    });
  }
  
  if (entities.pocketInventory) {
    data.push({
      range: `${SHEET_TABS.pocketInventory}!A2`,
      values: pocketToRows(entities.pocketInventory)
    });
  }
  
  if (entities.settings?.length) {
    data.push({
      range: `${SHEET_TABS.settings}!A2`,
      values: entities.settings.map(settingToRow)
    });
  }
  
  if (data.length === 0) return;
  
  await gapi.client.sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    valueInputOption: "USER_ENTERED",
    resource: { data }
  });
}

/**
 * Read all data from sheets
 */
export async function readAllFromSheets(spreadsheetId: string): Promise<{
  transactions: Transaction[];
  friends: Friend[];
  occasions: Occasion[];
  occasionExpenses: OccasionExpense[];
  prepayments: Prepayment[];
  assets: Asset[];
  pocketInventory: PocketInventory;
  settings: Settings[];
}> {
  const ranges = Object.values(SHEET_TABS);
  
  const response = await gapi.client.sheets.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges,
    majorDimension: "ROWS",
    valueRenderOption: "UNFORMATTED_VALUE"
  });
  
  const valueRanges = response.result.valueRanges || [];
  const result = {
    transactions: [] as Transaction[],
    friends: [] as Friend[],
    occasions: [] as Occasion[],
    occasionExpenses: [] as OccasionExpense[],
    prepayments: [] as Prepayment[],
    assets: [] as Asset[],
    pocketInventory: {} as PocketInventory,
    settings: [] as Settings[]
  };
  
  for (const vr of valueRanges) {
    const rows = vr.values || [];
    if (rows.length <= 1) continue; // Only headers
    
    const sheetName = vr.range?.split("!")[0] || "";
    const dataRows = rows.slice(1); // Skip header
    
    switch (sheetName) {
      case SHEET_TABS.transactions:
        result.transactions = dataRows.map(rowToTransaction);
        break;
      case SHEET_TABS.friends:
        result.friends = dataRows.map(rowToFriend);
        break;
      case SHEET_TABS.occasions:
        result.occasions = dataRows.map(rowToOccasion);
        break;
      case SHEET_TABS.occasionExpenses:
        result.occasionExpenses = dataRows.map(rowToOccasionExpense);
        break;
      case SHEET_TABS.prepayments:
        result.prepayments = dataRows.map(rowToPrepayment);
        break;
      case SHEET_TABS.assets:
        result.assets = dataRows.map(rowToAsset);
        break;
      case SHEET_TABS.pocketInventory:
        result.pocketInventory = dataRows.reduce((acc: PocketInventory, row: (string | number)[]) => {
          const denom = Number(row[0]) as DenominationKey;
          const count = Number(row[1]) || 0;
          acc[denom] = count;
          return acc;
        }, {} as PocketInventory);
        break;
      case SHEET_TABS.settings:
        result.settings = dataRows.map(rowToSetting);
        break;
    }
  }
  
  return result;
}

/**
 * Row parsers
 */
function cell(row: (string | number)[], index: number): string | number | undefined {
  return row[index];
}

function str(value: string | number | undefined): string {
  return value === undefined || value === null ? "" : String(value);
}

function optStr(value: string | number | undefined): string | undefined {
  const s = str(value);
  return s === "" ? undefined : s;
}

function safeJson<T>(value: string | number | undefined, fallback: T): T {
  try {
    const s = str(value);
    if (!s) return fallback;
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

function rowToTransaction(row: (string | number)[]): Transaction {
  return {
    id: str(cell(row, 0)),
    date: str(cell(row, 1)),
    type: cell(row, 2) as "INCOME" | "EXPENSE",
    amount: Number(cell(row, 3)) || 0,
    category: str(cell(row, 4)) as Category,
    paymentMethod: cell(row, 5) as "CASH" | "BANK" | "CARD" | "ONLINE",
    friendId: optStr(cell(row, 6)),
    occasionId: optStr(cell(row, 7)),
    note: str(cell(row, 8)),
    denominations: safeJson<PocketInventory>(cell(row, 9), {}),
    syncedAt: Number(cell(row, 10)) || 0,
    deletedAt: Number(cell(row, 11)) || 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function rowToFriend(row: (string | number)[]): Friend {
  return {
    id: str(cell(row, 0)),
    name: str(cell(row, 1)),
    phone: optStr(cell(row, 2)),
    avatarUrl: optStr(cell(row, 3)),
    createdAt: Number(cell(row, 4)) || 0,
    updatedAt: 0,
    deletedAt: Number(cell(row, 5)) || 0,
    syncedAt: 0
  };
}

function rowToOccasion(row: (string | number)[]): Occasion {
  return {
    id: str(cell(row, 0)),
    title: str(cell(row, 1)),
    date: str(cell(row, 2)),
    memberIds: safeJson<string[]>(cell(row, 3), []),
    createdAt: Number(cell(row, 4)) || 0,
    updatedAt: 0,
    deletedAt: Number(cell(row, 5)) || 0,
    syncedAt: 0
  };
}

function rowToOccasionExpense(row: (string | number)[]): OccasionExpense {
  return {
    id: str(cell(row, 0)),
    occasionId: str(cell(row, 1)),
    paidBy: str(cell(row, 2)),
    amount: Number(cell(row, 3)) || 0,
    splitAmong: safeJson<string[]>(cell(row, 4), []),
    description: str(cell(row, 5)),
    date: str(cell(row, 6)),
    syncedAt: Number(cell(row, 7)) || 0,
    deletedAt: Number(cell(row, 8)) || 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function rowToPrepayment(row: (string | number)[]): Prepayment {
  return {
    id: str(cell(row, 0)),
    occasionId: str(cell(row, 1)),
    friendId: str(cell(row, 2)),
    amount: Number(cell(row, 3)) || 0,
    date: str(cell(row, 4)),
    note: str(cell(row, 5)),
    syncedAt: Number(cell(row, 6)) || 0,
    deletedAt: Number(cell(row, 7)) || 0,
    createdAt: 0,
    updatedAt: 0
  };
}

function rowToAsset(row: (string | number)[]): Asset {
  return {
    id: str(cell(row, 0)),
    name: str(cell(row, 1)),
    type: cell(row, 2) as Asset["type"],
    value: Number(cell(row, 3)) || 0,
    institution: optStr(cell(row, 4)),
    note: optStr(cell(row, 5)),
    createdAt: Number(cell(row, 6)) || 0,
    updatedAt: 0,
    deletedAt: Number(cell(row, 7)) || 0,
    syncedAt: 0
  };
}

function rowToSetting(row: (string | number)[]): Settings {
  return {
    key: str(cell(row, 0)),
    value: str(cell(row, 1)),
    updatedAt: 0
  };
}

/**
 * Append single row (for real-time sync)
 */
export async function appendRow(
  spreadsheetId: string,
  tabName: string,
  values: (string | number)[]
): Promise<void> {
  await gapi.client.sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${tabName}!A:A`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    resource: { values: [values] }
  });
}

/**
 * Update specific row by ID (find row first, then update)
 */
export async function updateRowById(
  spreadsheetId: string,
  tabName: string,
  idColumn: number,
  id: string,
  values: (string | number)[]
): Promise<void> {
  // First, find the row
  const response = await gapi.client.sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${tabName}!A:Z`
  });
  
  const rows = response.result.values || [];
  let targetRow = -1;
  
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][idColumn]) === id) {
      targetRow = i + 1; // 1-indexed, plus header
      break;
    }
  }
  
  if (targetRow === -1) {
    // Row not found, append instead
    await appendRow(spreadsheetId, tabName, values);
    return;
  }
  
  await gapi.client.sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${tabName}!A${targetRow}`,
    valueInputOption: "USER_ENTERED",
    resource: { values: [values] }
  });
}
