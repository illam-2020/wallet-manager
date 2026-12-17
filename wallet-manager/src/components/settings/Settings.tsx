import { useState, useEffect } from 'react';
import { cn, formatCurrency } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Badge } from '../ui/Badge';
import { Sheet } from '../ui/Sheet';
import { useGoogleSheets, isGoogleConfigured } from '../../hooks/useGoogleSheets';
import { useSync } from '../../hooks/useSync';
import { SupabaseSettings } from './SupabaseSettings';
import { db } from '../../lib/db';
import { initializeSettings } from '../../lib/db';

interface SettingsProps {
  pocket: Record<number, number>;
  onAudit: (pocket: Record<number, number>) => void;
}

export function Settings({ pocket, onAudit }: SettingsProps) {
  const { 
    isConnected, 
    isConnecting, 
    isUnlocked, 
    needsPin, 
    spreadsheetId, 
    error, 
    connect, 
    unlockWithPin, 
    disconnect, 
    triggerSync 
  } = useGoogleSheets();
  
  const { isSyncing, lastSync, pendingCount, triggerSync: triggerSyncHook, clearError } = useSync();
  
  const [pin, setPin] = useState('');
  const [showPinEntry, setShowPinEntry] = useState(false);
  const [auditValues, setAuditValues] = useState<Record<number, number>>(pocket);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [counts, setCounts] = useState<{ transactions: number; friends: number } | null>(null);

  // Load local record counts for the storage info card.
  useEffect(() => {
    let cancelled = false;
    Promise.all([db.transactions.count(), db.friends.count()])
      .then(([transactions, friends]) => {
        if (!cancelled) setCounts({ transactions, friends });
      })
      .catch(() => {
        if (!cancelled) setCounts({ transactions: 0, friends: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync pocket changes with audit modal
  useEffect(() => {
    setAuditValues(pocket);
  }, [pocket]);

  const handleReset = async () => {
    await Promise.all([
      db.transactions.clear(),
      db.friends.clear(),
      db.occasions.clear(),
      db.occasionExpenses.clear(),
      db.prepayments.clear(),
      db.loans.clear(),
      db.assets.clear(),
      db.syncQueue.clear(),
      db.syncConflicts.clear()
    ]);
    await db.pocketInventory.toCollection().modify({ count: 0 });
    await initializeSettings();
    setShowResetConfirm(false);
    window.location.reload();
  };

  const handleUnlock = async () => {
    if (pin.length >= 4) {
      const success = await unlockWithPin(pin);
      if (success) {
        setPin('');
        setShowPinEntry(false);
      } else {
        setPin('');
        alert('Invalid PIN'); // In production, use toast
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Supabase Sync */}
      <SupabaseSettings />

      {/* Google Sheets Sync */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Cloud Sync (Google Sheets)
              </CardTitle>
              <CardDescription>Backup and sync your data across devices using your private Google Sheet</CardDescription>
            </div>
            {isConnected && isUnlocked && (
              <Badge variant="success">Connected</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0 space-y-4">
          {!isGoogleConfigured && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
              Google sign-in is not configured yet. Create an OAuth client in Google Cloud
              Console and set <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> in
              <code className="font-mono"> .env</code>, then restart the dev server.
              See README.md for the steps.
            </div>
          )}
          {!isConnected ? (
            <Button 
              variant="primary" 
              className="w-full" 
              onClick={connect} 
              disabled={isConnecting || !isGoogleConfigured}
              loading={isConnecting}
            >
              {isConnecting ? 'Connecting...' : 'Connect Google Account'}
            </Button>
          ) : needsPin ? (
            <div className="space-y-3">
              <Input
                label="Enter PIN"
                type="password"
                value={pin}
                onChange={e => setPin(e.target.value)}
                placeholder="4+ digit PIN"
                onKeyDown={e => e.key === 'Enter' && handleUnlock()}
              />
              <Button variant="primary" className="w-full" onClick={handleUnlock}>
                Unlock & Sync
              </Button>
              <p className="text-sm text-surface-500 text-center">
                Your PIN encrypts your Google tokens locally. Never stored on our servers.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-surface-50 rounded-xl">
                <div>
                  <p className="font-medium text-surface-900">Spreadsheet</p>
                  <p className="text-sm text-surface-500 font-mono truncate max-w-[200px]">{spreadsheetId}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => window.open(`https://docs.google.com/spreadsheets/d/${spreadsheetId}`, '_blank')}>
                  Open Sheet
                </Button>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-surface-900">Auto Sync</p>
                  <p className="text-sm text-surface-500">Every 30 seconds when online</p>
                </div>
                <span className={cn('px-3 py-1 rounded-full text-sm font-medium', isSyncing ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700')}>
                  {isSyncing ? 'Syncing...' : 'Idle'}
                </span>
              </div>
              
              {lastSync && (
                <p className="text-sm text-surface-500">
                  Last synced: {new Date(lastSync).toLocaleString()}
                </p>
              )}
              
              {pendingCount > 0 && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-xl">
                  <p className="text-sm text-yellow-800">
                    {pendingCount} change{pendingCount !== 1 ? 's' : ''} pending sync
                  </p>
                </div>
              )}
              
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between">
                  <p className="text-sm text-red-800">{error}</p>
                  <Button variant="ghost" size="sm" onClick={clearError}>Dismiss</Button>
                </div>
              )}
              
              <div className="flex gap-3 pt-2">
                <Button variant="primary" onClick={triggerSync} disabled={isSyncing} loading={isSyncing} className="flex-1">
                  Sync Now
                </Button>
                <Button variant="danger" onClick={disconnect} className="flex-1">
                  Disconnect
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pocket Audit */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                Pocket Audit
              </CardTitle>
              <CardDescription>Manually verify and adjust your physical cash denominations</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-surface-50 rounded-xl">
              <span className="text-sm font-medium text-surface-700">Total Cash</span>
              <span className="text-lg font-bold text-primary-600">
                {formatCurrency(Object.entries(pocket).reduce((sum, [d, c]) => sum + Number(d) * c, 0))}
              </span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto">
              {Object.entries(pocket)
                .sort(([a], [b]) => Number(b) - Number(a))
                .map(([denom, count]) => (
                  <div key={denom} className="flex items-center justify-between p-3 rounded-xl bg-white border border-surface-200">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{Number(denom) >= 20 ? '💵' : '🪙'}</span>
                      <div>
                        <p className="font-medium text-surface-900">LKR {denom}</p>
                        <p className="text-sm text-surface-500 font-mono">Value: {formatCurrency(Number(denom))} each</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAuditValues(prev => ({ ...prev, [Number(denom)]: Math.max(0, prev[Number(denom)] - 1) }))}
                        disabled={auditValues[Number(denom)] <= 0}
                        className="btn-ghost p-2 min-w-[40px] min-h-[40px]"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                        </svg>
                      </button>
                      <span className="font-mono text-xl font-bold text-surface-900 min-w-[48px] text-center">{auditValues[Number(denom)]}</span>
                      <button
                        onClick={() => setAuditValues(prev => ({ ...prev, [Number(denom)]: prev[Number(denom)] + 1 }))}
                        className="btn-ghost p-2 min-w-[40px] min-h-[40px]"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                      </button>
                      <span className="text-sm text-surface-500 font-mono min-w-[60px] text-right">
                        {formatCurrency(Number(denom) * auditValues[Number(denom)])}
                      </span>
                    </div>
                  </div>
                ))}
            </div>

            <Button variant="primary" className="w-full" onClick={() => onAudit(auditValues)}>
              Save Audit
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
            </svg>
            Data Management
          </CardTitle>
          <CardDescription>Manage your local data and privacy settings</CardDescription>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          <Button variant="outline" className="w-full justify-start" onClick={() => setShowResetConfirm(true)}>
            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            <div className="text-left">
              <p className="font-medium text-red-600">Reset All Data</p>
              <p className="text-sm text-surface-500">Clear all transactions, friends, occasions, and pocket data</p>
            </div>
          </Button>
          
          <div className="pt-4 border-t border-surface-100">
            <h4 className="font-medium text-surface-900 mb-3">Storage Info</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="p-3 bg-surface-50 rounded-xl">
                <p className="text-surface-500">Transactions</p>
                <p className="font-mono font-semibold text-surface-900">{counts ? counts.transactions : '—'}</p>
              </div>
              <div className="p-3 bg-surface-50 rounded-xl">
                <p className="text-surface-500">Friends</p>
                <p className="font-mono font-semibold text-surface-900">{counts ? counts.friends : '—'}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            About
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-surface-600">Version</span>
            <span className="font-mono text-surface-900">1.1.0</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-surface-600">Storage</span>
            <span className="font-mono text-surface-900">IndexedDB (Local)</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-surface-600">Currency</span>
            <span className="font-mono text-surface-900">LKR (Sri Lankan Rupee)</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-surface-600">Denominations</span>
            <span className="font-mono text-surface-900">1,2,5,10 coins • 20,50,100,500,1000,2000,5000 notes</span>
          </div>
        </CardContent>
      </Card>

      {/* Reset Confirm */}
      <Sheet
        open={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        title="Reset All Data"
        description="This clears your transactions, friends, occasions and cash counts. Your Google connection is kept."
        maxHeight="60vh"
      >
        <div className="p-5 space-y-4">
          <p className="text-sm text-surface-600">
            This cannot be undone. Make sure anything important is synced to your Google Sheet first.
          </p>
          <div className="flex gap-3 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowResetConfirm(false)}>
              Cancel
            </Button>
            <Button variant="danger" className="flex-1" onClick={handleReset}>
              Yes, clear everything
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}