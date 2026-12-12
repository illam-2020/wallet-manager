import type {
  Occasion,
  Friend,
  OccasionExpense,
  Prepayment,
  FriendBalance,
  OccasionBalance,
  Settlement,
  Transaction
} from '../types';

export const USER_ID = 'USER';

/**
 * Balances for a single occasion.
 * Convention: positive balance = that person is owed money (they paid out more
 * than their share); negative = they still owe money into the pot.
 */
export function calculateOccasionBalances(
  occasion: Occasion,
  friends: Friend[],
  expenses: OccasionExpense[],
  prepayments: Prepayment[]
): FriendBalance[] {
  const memberIds = [...occasion.memberIds, USER_ID];
  const friendMap = new Map(friends.map(f => [f.id, f]));

  const balances: Record<string, number> = {};
  memberIds.forEach(id => (balances[id] = 0));

  for (const expense of expenses) {
    const splitCount = expense.splitAmong.length;
    if (splitCount === 0) continue;
    const share = expense.amount / splitCount;
    balances[expense.paidBy] = (balances[expense.paidBy] || 0) + expense.amount;
    for (const participantId of expense.splitAmong) {
      balances[participantId] = (balances[participantId] || 0) - share;
    }
  }

  for (const prepayment of prepayments) {
    balances[prepayment.friendId] = (balances[prepayment.friendId] || 0) + prepayment.amount;
    balances[USER_ID] = (balances[USER_ID] || 0) - prepayment.amount;
  }

  return memberIds.map(id => {
    const friend = id === USER_ID ? undefined : friendMap.get(id);
    const name = id === USER_ID ? 'You' : friend?.name || 'Unknown';
    return {
      friendId: id,
      friendName: name,
      totalOwed: Math.round(balances[id] * 100) / 100,
      occasions: [
        {
          occasionId: occasion.id,
          occasionTitle: occasion.title,
          balance: Math.round(balances[id] * 100) / 100,
          expenses: expenses.filter(e => e.paidBy === id || e.splitAmong.includes(id)),
          prepayments: prepayments.filter(p => p.friendId === id)
        }
      ]
    };
  });
}

/**
 * Net balances per friend, bilateral with the user.
 * Settlement transactions (category "Friend Repayment") are applied so that a
 * confirmed settlement clears the debt.
 */
export function calculateNetBalances(
  occasions: Occasion[],
  friends: Friend[],
  allExpenses: OccasionExpense[],
  allPrepayments: Prepayment[],
  settlements: Transaction[] = []
): FriendBalance[] {
  const friendMap = new Map(friends.map(f => [f.id, f]));
  const allMemberIds = new Set<string>([USER_ID]);
  occasions.forEach(o => o.memberIds.forEach(id => allMemberIds.add(id)));

  const netBalances: Record<string, number> = {};
  const occasionDetails: Record<string, OccasionBalance[]> = {};
  allMemberIds.forEach(id => {
    netBalances[id] = 0;
    occasionDetails[id] = [];
  });

  for (const occasion of occasions) {
    const occExpenses = allExpenses.filter(e => e.occasionId === occasion.id);
    const occPrepayments = allPrepayments.filter(p => p.occasionId === occasion.id);
    const balances = calculateOccasionBalances(occasion, friends, occExpenses, occPrepayments);
    for (const b of balances) {
      netBalances[b.friendId] = (netBalances[b.friendId] || 0) + b.totalOwed;
      occasionDetails[b.friendId].push(...b.occasions);
    }
  }

  // Apply confirmed settlements: money already moved between you and a friend.
  for (const tx of settlements) {
    if (tx.deletedAt || !tx.friendId) continue;
    if (tx.category !== 'Friend Repayment') continue;
    // Friend paid you → their debt to you shrinks (balance moves toward 0).
    if (tx.type === 'INCOME') {
      netBalances[tx.friendId] = (netBalances[tx.friendId] || 0) + tx.amount;
    } else {
      // You paid the friend → what you owe them shrinks.
      netBalances[tx.friendId] = (netBalances[tx.friendId] || 0) - tx.amount;
    }
  }

  return Array.from(allMemberIds)
    .filter(id => id !== USER_ID)
    .map(id => ({
      friendId: id,
      friendName: friendMap.get(id)?.name || 'Unknown',
      totalOwed: Math.round(netBalances[id] * 100) / 100,
      occasions: occasionDetails[id] || []
    }));
}

/** Net position of the user across all friends. Positive = you are owed. */
export function getUserNetBalance(balances: FriendBalance[]): number {
  return Math.round(
    balances.reduce((sum, b) => sum - b.totalOwed, 0) * 100
  ) / 100;
}

/**
 * For a personal ledger the settlement is always bilateral with the user:
 * a friend either pays you or you pay the friend. No cross-friend netting.
 * A negative friend balance means the friend owes the user.
 */
export function calculateSettlements(balances: FriendBalance[]): Settlement[] {
  return balances
    .filter(b => Math.abs(b.totalOwed) >= 0.01)
    .map(b =>
      b.totalOwed < 0
        ? { from: b.friendId, to: USER_ID, amount: Math.abs(b.totalOwed) }
        : { from: USER_ID, to: b.friendId, amount: b.totalOwed }
    );
}

export function generateWhatsAppMessage(
  friendName: string,
  amount: number,
  occasionTitle: string,
  isReminder: boolean = false
): string {
  const prefix = isReminder ? '🔔 Reminder: ' : '';
  return `${prefix}Hi ${friendName}, quick note about ${occasionTitle}. The balance is LKR ${amount.toFixed(2)}. Please settle when convenient. Thanks!`;
}

export function generateSettlementSummary(
  settlements: Settlement[],
  friends: Friend[],
  userName: string = 'Me'
): string {
  if (settlements.length === 0) return 'All settled up! 🎉';
  const friendMap = new Map(friends.map(f => [f.id, f.name]));
  const nameOf = (id: string) => (id === USER_ID ? userName : friendMap.get(id) || id);

  let message = '💰 Settlement Summary:\n\n';
  for (const s of settlements) {
    message += `${nameOf(s.from)} pays ${nameOf(s.to)}: LKR ${s.amount.toFixed(2)}\n`;
  }
  return message.trim();
}
