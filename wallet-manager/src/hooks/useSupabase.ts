import { useState, useEffect, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  uploadLocalDataToSupabase,
  syncWithSupabase,
  describeSyncSummary,
  type SyncSummary
} from '../lib/supabase-sync';

export function useSupabase() {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lastPulled, setLastPulled] = useState(0);

  useEffect(() => {
    if (!supabase) {
      setInitializing(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setInitializing(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }, []);

  const signIn = useCallback((email: string, password: string) => {
    return run(async () => {
      if (!supabase) throw new Error('Supabase is not configured');
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
    });
  }, [run]);

  const signUp = useCallback((email: string, password: string) => {
    return run(async () => {
      if (!supabase) throw new Error('Supabase is not configured');
      const { data, error: authError } = await supabase.auth.signUp({ email, password });
      if (authError) throw authError;
      setMessage(
        data.session
          ? 'Account created and signed in. Upload your local data to get started.'
          : 'Account created. Check your email to confirm, then sign in.'
      );
    });
  }, [run]);

  const signOut = useCallback(() => {
    return run(async () => {
      if (!supabase) return;
      const { error: authError } = await supabase.auth.signOut();
      if (authError) throw authError;
      setLastPulled(0);
    });
  }, [run]);

  const uploadLocal = useCallback(() => {
    return run(async () => {
      if (!user) throw new Error('Sign in first');
      const summary: SyncSummary = await uploadLocalDataToSupabase(user.id);
      setMessage(describeSyncSummary(summary, 'Uploaded'));
    });
  }, [run, user]);

  const syncNow = useCallback(() => {
    return run(async () => {
      if (!user) throw new Error('Sign in first');
      const summary: SyncSummary = await syncWithSupabase(user.id);
      setLastPulled(summary.totalPulled);
      setMessage(describeSyncSummary(summary, 'Synced'));
    });
  }, [run, user]);

  return {
    configured: isSupabaseConfigured,
    user,
    initializing,
    busy,
    error,
    message,
    lastPulled,
    signIn,
    signUp,
    signOut,
    uploadLocal,
    syncNow
  };
}
