import * as XLSX from "xlsx";
import { formatCurrency, formatDate } from "./utils";
import type { Occasion, Friend, OccasionExpense, Prepayment, FriendBalance } from "../types";

export interface OccasionExportData {
  occasion: Occasion;
  friends: Friend[];
  expenses: OccasionExpense[];
  prepayments: Prepayment[];
  balances: FriendBalance[];
}

/**
 * Generate Excel workbook for an occasion
 */
export function generateOccasionExcel(data: OccasionExportData): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const { occasion, friends, expenses, prepayments, balances } = data;
  
  const friendMap = new Map(friends.map(f => [f.id, f]));
  const getName = (id: string) => id === "USER" ? "You" : friendMap.get(id)?.name || id;

  // Sheet 1: Summary
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalPrepayments = prepayments.reduce((sum, p) => sum + p.amount, 0);
  const userBalance = balances.find(b => b.friendId === "USER")?.totalOwed || 0;
  
  const summaryData = [
    ["Occasion Summary", ""],
    ["Title", occasion.title],
    ["Date", formatDate(occasion.date)],
    ["Members", occasion.memberIds.map(id => getName(id)).join(", ")],
    ["", ""],
    ["Financial Summary", ""],
    ["Total Expenses", formatCurrency(totalExpenses)],
    ["Total Prepayments Received", formatCurrency(totalPrepayments)],
    ["Your Net Balance", formatCurrency(userBalance)],
    ["Status", userBalance > 0 ? "Others owe you" : userBalance < 0 ? "You owe others" : "Settled"],
    ["", ""],
    ["Export Date", new Date().toLocaleString()],
  ];
  
  const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);
  summaryWs["!cols"] = [{ wch: 30 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

  // Sheet 2: Expenses
  const expenseHeaders = ["Date", "Description", "Paid By", "Amount", "Split Among", "Split Type", "Your Share"];
  const expenseRows = expenses.map(e => {
    const paidByName = getName(e.paidBy);
    const splitNames = e.splitAmong.map(id => getName(id)).join(", ");
    const isCustomSplit = e.customSplits && Object.keys(e.customSplits).length > 0;
    let yourShare = 0;
    
    if (e.customSplits && e.customSplits["USER"]) {
      yourShare = e.customSplits["USER"];
    } else if (e.splitAmong.includes("USER")) {
      yourShare = e.amount / e.splitAmong.length;
    }
    
    return [
      formatDate(e.date),
      e.description,
      paidByName,
      formatCurrency(e.amount),
      splitNames,
      isCustomSplit ? "Custom" : "Equal",
      formatCurrency(yourShare)
    ];
  });
  
  const expenseData = [expenseHeaders, ...expenseRows];
  const expenseWs = XLSX.utils.aoa_to_sheet(expenseData);
  expenseWs["!cols"] = [
    { wch: 12 }, { wch: 25 }, { wch: 15 }, { wch: 15 }, 
    { wch: 30 }, { wch: 12 }, { wch: 15 }
  ];
  XLSX.utils.book_append_sheet(wb, expenseWs, "Expenses");

  // Sheet 3: Prepayments
  const prepaymentHeaders = ["Date", "Friend", "Amount", "Note"];
  const prepaymentRows = prepayments.map(p => [
    formatDate(p.date),
    getName(p.friendId),
    formatCurrency(p.amount),
    p.note || ""
  ]);
  
  const prepaymentData = [prepaymentHeaders, ...prepaymentRows];
  const prepaymentWs = XLSX.utils.aoa_to_sheet(prepaymentData);
  prepaymentWs["!cols"] = [{ wch: 12 }, { wch: 20 }, { wch: 15 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, prepaymentWs, "Prepayments");

  // Sheet 4: Balances
  const balanceHeaders = ["Friend", "Total Balance", "Status", "Expenses Count", "Prepayments Count"];
  const balanceRows = balances
    .filter(b => b.friendId !== "USER")
    .map(b => {
      const friend = friendMap.get(b.friendId);
      const friendName = friend?.name || b.friendId;
      const status = b.totalOwed > 0 ? "Gets back" : b.totalOwed < 0 ? "Pays" : "Settled";
      const expenseCount = b.occasions.reduce((sum, o) => sum + o.expenses.length, 0);
      const prepaymentCount = b.occasions.reduce((sum, o) => sum + o.prepayments.length, 0);
      
      return [
        friendName,
        formatCurrency(b.totalOwed),
        status,
        expenseCount,
        prepaymentCount
      ];
    });
  
  const balanceData = [balanceHeaders, ...balanceRows];
  const balanceWs = XLSX.utils.aoa_to_sheet(balanceData);
  balanceWs["!cols"] = [{ wch: 20 }, { wch: 18 }, { wch: 12 }, { wch: 15 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, balanceWs, "Balances");

  return wb;
}

/**
 * Download Excel file
 */
export function downloadExcel(wb: XLSX.WorkBook, filename: string): void {
  XLSX.writeFile(wb, filename);
}

/**
 * Generate and download occasion Excel
 */
export function exportOccasionToExcel(data: OccasionExportData): void {
  const wb = generateOccasionExcel(data);
  const safeTitle = data.occasion.title.replace(/[^a-zA-Z0-9]/g, "_");
  const filename = `${safeTitle}_${data.occasion.date.split("T")[0]}.xlsx`;
  downloadExcel(wb, filename);
}
