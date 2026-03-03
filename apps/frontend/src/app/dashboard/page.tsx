'use client';

import { AuthGuard } from '@/components/auth-guard';
import { useRequireAuth } from '@/hooks/use-auth';
import Link from 'next/link';

function DashboardContent() {
  const { user, signOut, isSigningOut } = useRequireAuth();

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Welcome, {user?.displayName || user?.email}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
              Home
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={isSigningOut}
              className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50"
            >
              {isSigningOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </div>

        <div className="mt-8 rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Account Info
          </h2>
          <dl className="mt-4 space-y-3">
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">User ID</dt>
              <dd className="font-mono text-xs">{user?.id}</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">Email</dt>
              <dd>{user?.email}</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">Display Name</dt>
              <dd>{user?.displayName || '—'}</dd>
            </div>
          </dl>
        </div>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
