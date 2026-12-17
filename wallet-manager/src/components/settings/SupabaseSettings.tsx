import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Badge } from '../ui/Badge';
import { useSupabase } from '../../hooks/useSupabase';

export function SupabaseSettings() {
  const {
    configured,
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
  } = useSupabase();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmUpload, setConfirmUpload] = useState(false);

  const canSubmit = email.trim().length > 0 && password.length >= 6;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
              </svg>
              Cloud Sync (Supabase)
            </CardTitle>
            <CardDescription>Store your data online and access it across devices with your account</CardDescription>
          </div>
          {user && <Badge variant="success">Connected</Badge>}
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-4">
        {!configured ? (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 space-y-1">
            <p>
              Supabase is not configured yet. Create a project at supabase.com, run{' '}
              <code className="font-mono">src/lib/supabase-schema.sql</code> in the SQL editor, then set{' '}
              <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in <code className="font-mono">.env</code>.
            </p>
            <p>Restart the dev server after adding the keys.</p>
          </div>
        ) : initializing ? (
          <p className="text-sm text-surface-500">Checking session…</p>
        ) : !user ? (
          <div className="space-y-3">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete="current-password"
              onKeyDown={e => {
                if (e.key === 'Enter' && canSubmit) signIn(email.trim(), password);
              }}
            />
            <div className="flex gap-3">
              <Button
                variant="primary"
                className="flex-1"
                disabled={!canSubmit || busy}
                loading={busy}
                onClick={() => signIn(email.trim(), password)}
              >
                Sign In
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled={!canSubmit || busy}
                onClick={() => signUp(email.trim(), password)}
              >
                Create Account
              </Button>
            </div>
            <p className="text-xs text-surface-500 text-center">
              Your data stays private — every row is protected by row-level security tied to your account.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-surface-50 rounded-xl">
              <div className="min-w-0">
                <p className="font-medium text-surface-900">Signed in as</p>
                <p className="text-sm text-surface-500 font-mono truncate">{user.email}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="primary"
                className="flex-1"
                disabled={busy}
                loading={busy}
                onClick={syncNow}
              >
                Sync Now
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled={busy}
                onClick={() => setConfirmUpload(true)}
              >
                Upload Local Data
              </Button>
            </div>

            {confirmUpload && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                <p className="text-sm text-blue-800 font-medium">Upload all local data to Supabase?</p>
                <p className="text-xs text-blue-700">
                  Transactions, friends, occasions, expenses, prepayments, loans, assets, pocket counts and settings
                  will be uploaded to your account. Rows with the same ID in the cloud are overwritten by the local copy.
                </p>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" className="flex-1" onClick={() => setConfirmUpload(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    disabled={busy}
                    onClick={() => {
                      setConfirmUpload(false);
                      uploadLocal();
                    }}
                  >
                    Yes, upload
                  </Button>
                </div>
              </div>
            )}

            {message && (
              <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-sm text-green-800">
                {message}
                {lastPulled > 0 && (
                  <div className="mt-2">
                    <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                      Reload to see pulled changes
                    </Button>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                {error}
              </div>
            )}

            <Button variant="danger" className="w-full" disabled={busy} onClick={signOut}>
              Sign Out
            </Button>
          </div>
        )}

        {!user && error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}
        {!user && message && (
          <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-sm text-green-800">
            {message}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
