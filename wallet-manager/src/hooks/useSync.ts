import { useState, useEffect, useCallback } from 'react';
import { startSyncLoop, stopSyncLoop, performFullSync, type SyncStatus, setSyncStatusCallback } from '../lib/sync-engine';

export function useSync() {
  const [status, setStatus] = useState<SyncStatus>({
    isSyncing: false,
    lastSync: null,
    pendingCount: 0,
    error: null
  });

  useEffect(() => {
    setSyncStatusCallback(setStatus);
    startSyncLoop();
    
    return () => {
      stopSyncLoop();
      setSyncStatusCallback(null);
    };
  }, []);

  const triggerSync = useCallback(async () => {
    await performFullSync();
  }, []);

  const clearError = useCallback(() => {
    setStatus(prev => ({ ...prev, error: null }));
  }, []);

  return {
    ...status,
    triggerSync,
    clearError
  };
}