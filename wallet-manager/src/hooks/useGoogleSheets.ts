import { useState, useEffect, useCallback } from 'react';
import { initGapi, signIn, signOut, createSpreadsheet } from '../lib/sheets-api';
import { db } from '../lib/db';
import { encryptWithPin, hashPin, verifyPin } from '../lib/crypto';
import { setSpreadsheetId, startSyncLoop, stopSyncLoop, performFullSync } from '../lib/sync-engine';

const CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ||
  'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';

export const isGoogleConfigured = !CLIENT_ID.startsWith('YOUR_GOOGLE_CLIENT_ID');

type Phase = 'idle' | 'connecting' | 'needs-pin' | 'ready';

export function useGoogleSheets() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [isConnecting, setIsConnecting] = useState(false);
  const [spreadsheetId, setSpreadsheetIdState] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hasExistingPin, setHasExistingPin] = useState(false);

  // Restore previously connected sheet (still requires PIN to unlock).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sheet = await db.settings.get('spreadsheetId');
      const pinHash = await db.settings.get('pinHash');
      if (cancelled) return;
      if (sheet?.value) {
        setSpreadsheetIdState(sheet.value);
        setHasExistingPin(!!pinHash?.value);
        setPhase('needs-pin');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setError(null);
    try {
      await initGapi(CLIENT_ID);
      const tokens = await signIn();
      if (!tokens) throw new Error('Sign-in was cancelled');

      // Reuse an existing sheet if we already stored one, otherwise create.
      const stored = await db.settings.get('spreadsheetId');
      let sheetId = stored?.value || '';
      if (!sheetId) {
        sheetId = await createSpreadsheet('LKR Wallet Manager');
        await db.settings.put({ key: 'spreadsheetId', value: sheetId, updatedAt: Date.now() });
      }

      const pinHash = await db.settings.get('pinHash');
      setSpreadsheetIdState(sheetId);
      setHasExistingPin(!!pinHash?.value);
      setPhase('needs-pin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setIsConnecting(false);
    }
  }, []);

  /**
   * Verify (or create) the PIN, persist the sheet id and start background sync.
   * Tokens are handled by Google's own auth session; the PIN protects the
   * locally stored sheet pointer and acts as an app lock.
   */
  const unlockWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      try {
        const pinHash = await db.settings.get('pinHash');
        const pinSalt = await db.settings.get('pinSalt');

        if (!pinHash?.value || !pinSalt?.value) {
          if (pin.length < 4) return false;
          const { hash, salt } = await hashPin(pin);
          await db.settings.put({ key: 'pinHash', value: hash, updatedAt: Date.now() });
          await db.settings.put({ key: 'pinSalt', value: salt, updatedAt: Date.now() });
        } else {
          const valid = await verifyPin(pin, pinHash.value, pinSalt.value);
          if (!valid) return false;
        }

        // Make sure a sheet exists and is configured.
        let sheetId = spreadsheetId;
        if (!sheetId) {
          const stored = await db.settings.get('spreadsheetId');
          sheetId = stored?.value || '';
        }
        if (!sheetId) {
          await initGapi(CLIENT_ID);
          await signIn();
          sheetId = await createSpreadsheet('LKR Wallet Manager');
          await db.settings.put({ key: 'spreadsheetId', value: sheetId, updatedAt: Date.now() });
        }

        // Store an encrypted copy of the current access token as a convenience
        // (optional - Google keeps the live session).
        try {
          await initGapi(CLIENT_ID);
          const tokens = await signIn();
          if (tokens) {
            const encAccess = await encryptWithPin(tokens.accessToken, pin);
            const encRefresh = tokens.refreshToken ? await encryptWithPin(tokens.refreshToken, pin) : '';
            await db.settings.put({ key: 'encryptedAccessToken', value: encAccess, updatedAt: Date.now() });
            await db.settings.put({ key: 'encryptedRefreshToken', value: encRefresh, updatedAt: Date.now() });
            await db.settings.put({ key: 'tokenExpiresAt', value: String(tokens.expiresAt), updatedAt: Date.now() });
          }
        } catch {
          // Token snapshot is best-effort only.
        }

        setSpreadsheetIdState(sheetId);
        setSpreadsheetId(sheetId);
        startSyncLoop();
        void performFullSync();
        setPhase('ready');
        return true;
      } catch (err) {
        console.error('Unlock failed:', err);
        setError(err instanceof Error ? err.message : 'Unlock failed');
        return false;
      }
    },
    [spreadsheetId]
  );

  const disconnect = useCallback(async () => {
    stopSyncLoop();
    try {
      await signOut();
    } catch {
      // ignore
    }
    await db.settings.put({ key: 'spreadsheetId', value: '', updatedAt: Date.now() });
    await db.settings.put({ key: 'encryptedRefreshToken', value: '', updatedAt: Date.now() });
    await db.settings.put({ key: 'encryptedAccessToken', value: '', updatedAt: Date.now() });
    setSpreadsheetId('');
    setSpreadsheetIdState('');
    setPhase('idle');
  }, []);

  const triggerSync = useCallback(async () => {
    if (phase === 'ready') await performFullSync();
  }, [phase]);

  return {
    phase,
    isConnected: phase === 'needs-pin' || phase === 'ready',
    isConnecting,
    isUnlocked: phase === 'ready',
    needsPin: phase === 'needs-pin',
    hasExistingPin,
    spreadsheetId,
    error,
    connect,
    unlockWithPin,
    disconnect,
    triggerSync
  };
}
