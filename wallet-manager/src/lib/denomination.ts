import type { DenominationKey, PocketInventory, DenominationBreakdown, OptimalPaymentResult } from '../types';

export const DENOMINATIONS: DenominationKey[] = [5000, 2000, 1000, 500, 100, 50, 20, 10, 5, 2, 1];
export const NOTES: DenominationKey[] = [5000, 2000, 1000, 500, 100, 50, 20];
export const COINS: DenominationKey[] = [10, 5, 2, 1];

export const EMPTY_POCKET: PocketInventory = {
  5000: 0, 2000: 0, 1000: 0, 500: 0, 100: 0, 50: 0, 20: 0,
  10: 0, 5: 0, 2: 0, 1: 0
};

export const DENOMINATION_LABELS: Record<number, string> = {
  5000: '5000', 2000: '2000', 1000: '1000', 500: '500',
  100: '100', 50: '50', 20: '20', 10: '10', 5: '5', 2: '2', 1: '1'
};

export const DENOMINATION_TYPES: Record<number, 'note' | 'coin'> = {
  5000: 'note', 2000: 'note', 1000: 'note', 500: 'note',
  100: 'note', 50: 'note', 20: 'note',
  10: 'coin', 5: 'coin', 2: 'coin', 1: 'coin'
};

/** Smallest number of pieces needed to make up `amount` using LKR denominations. */
export function calculateIncomeBreakdown(amount: number): DenominationBreakdown {
  const denominations: PocketInventory = {};
  let remaining = Math.max(0, Math.round(amount));

  for (const denom of DENOMINATIONS) {
    if (remaining >= denom) {
      const count = Math.floor(remaining / denom);
      denominations[denom] = count;
      remaining -= count * denom;
    }
  }

  return { denominations, total: amount, remainder: remaining };
}

export function calculatePocketTotal(pocket: PocketInventory): number {
  return Object.entries(pocket).reduce((sum, [denom, count]) => sum + Number(denom) * (count || 0), 0);
}

export function calculateDenominationTotal(breakdown: PocketInventory): number {
  return Object.entries(breakdown).reduce((sum, [denom, count]) => sum + Number(denom) * (count || 0), 0);
}

interface AvailableDenom { denom: DenominationKey; count: number }

function availableFrom(pocket: PocketInventory): AvailableDenom[] {
  const out: AvailableDenom[] = [];
  for (const denom of DENOMINATIONS) {
    const count = pocket[denom] || 0;
    if (count > 0) out.push({ denom, count });
  }
  return out;
}

/**
 * Bounded-knapsack search for an exact payment using the pieces that are
 * actually in the pocket. Returns null when an exact match is impossible.
 */
export function findExactPayment(amount: number, pocket: PocketInventory): PocketInventory | null {
  const target = Math.round(amount);
  if (target <= 0) return {};

  const available = availableFrom(pocket);
  const dp: number[] = new Array(target + 1).fill(Infinity);
  const choice: (PocketInventory | null)[] = new Array(target + 1).fill(null);
  dp[0] = 0;
  choice[0] = {};

  for (const { denom, count } of available) {
    for (let c = 1; c <= count; c++) {
      for (let i = target; i >= denom; i--) {
        if (dp[i - denom] !== Infinity && dp[i - denom] + 1 < dp[i]) {
          dp[i] = dp[i - denom] + 1;
          const prev = choice[i - denom] || {};
          choice[i] = { ...prev, [denom]: (prev[denom] || 0) + 1 };
        }
      }
    }
  }

  return dp[target] === Infinity ? null : choice[target];
}

/**
 * Work out how to pay `amount` from the pocket.
 * - If an exact combination exists, use it.
 * - Otherwise over-pay by the smallest possible margin and receive change.
 */
export function calculateOptimalPayment(amount: number, pocket: PocketInventory): OptimalPaymentResult {
  const target = Math.round(amount);
  if (target <= 0) return { give: {}, receive: {}, netGiven: 0, canPayExact: true };

  const available = availableFrom(pocket);
  const totalAvailable = calculatePocketTotal(pocket);
  if (totalAvailable < target) {
    return { give: {}, receive: {}, netGiven: 0, canPayExact: false };
  }

  // Very large amounts: fall back to the simple greedy overpay to stay fast.
  if (target > 200000) {
    return greedyPayment(target, available);
  }

  // Bounded knapsack over every reachable total up to target + 5000 (the
  // smallest possible over-pay can never exceed the largest note).
  const limit = Math.min(totalAvailable, target + 5000);
  const dp: number[] = new Array(limit + 1).fill(Infinity);
  const choice: (PocketInventory | null)[] = new Array(limit + 1).fill(null);
  dp[0] = 0;
  choice[0] = {};

  for (const { denom, count } of available) {
    for (let c = 1; c <= count; c++) {
      for (let i = limit; i >= denom; i--) {
        if (dp[i - denom] !== Infinity && dp[i - denom] + 1 < dp[i]) {
          dp[i] = dp[i - denom] + 1;
          const prev = choice[i - denom] || {};
          choice[i] = { ...prev, [denom]: (prev[denom] || 0) + 1 };
        }
      }
    }
  }

  for (let total = target; total <= limit; total++) {
    if (dp[total] === Infinity) continue;
    const give = choice[total] as PocketInventory;
    if (total === target) {
      return { give, receive: {}, netGiven: target, canPayExact: true };
    }
    return {
      give,
      receive: calculateIncomeBreakdown(total - target).denominations,
      netGiven: target,
      canPayExact: false
    };
  }

  return greedyPayment(target, available);
}

function greedyPayment(target: number, available: AvailableDenom[]): OptimalPaymentResult {
  let remaining = target;
  const give: PocketInventory = {};
  for (const { denom, count } of available) {
    if (remaining <= 0) break;
    const needed = Math.ceil(remaining / denom);
    const use = Math.min(needed, count);
    if (use > 0) {
      give[denom] = use;
      remaining -= use * denom;
    }
  }

  if (remaining > 0) {
    return { give: {}, receive: {}, netGiven: 0, canPayExact: false };
  }

  const givenTotal = calculateDenominationTotal(give);
  const change = calculateIncomeBreakdown(givenTotal - target);
  return { give, receive: change.denominations, netGiven: target, canPayExact: false };
}

export function applyIncomeToPocket(pocket: PocketInventory, received: PocketInventory): PocketInventory {
  const next = { ...pocket };
  for (const [denom, count] of Object.entries(received)) {
    next[Number(denom)] = (next[Number(denom)] || 0) + (count || 0);
  }
  return next;
}

export function applyExpenseToPocket(pocket: PocketInventory, give: PocketInventory, receive: PocketInventory): PocketInventory {
  const next = { ...pocket };
  for (const [denom, count] of Object.entries(give)) {
    next[Number(denom)] = Math.max(0, (next[Number(denom)] || 0) - (count || 0));
  }
  for (const [denom, count] of Object.entries(receive)) {
    next[Number(denom)] = (next[Number(denom)] || 0) + (count || 0);
  }
  return next;
}

export function formatDenomination(denom: number): string {
  const prefix = DENOMINATION_TYPES[denom] === 'note' ? '💵' : '🪙';
  return `${prefix} LKR ${DENOMINATION_LABELS[denom]}`;
}

export function getDenominationColor(denom: number): string {
  if (denom >= 1000) return 'text-purple-600 bg-purple-50 border-purple-200';
  if (denom >= 100) return 'text-blue-600 bg-blue-50 border-blue-200';
  if (denom >= 20) return 'text-green-600 bg-green-50 border-green-200';
  return 'text-amber-600 bg-amber-50 border-amber-200';
}
