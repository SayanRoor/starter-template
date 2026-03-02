'use client';

import { trpc } from '@/lib/trpc';

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

interface StatusDotProps {
  status: 'connected' | 'disconnected' | 'pending';
}

function StatusDot({ status }: StatusDotProps) {
  if (status === 'pending') {
    return (
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-muted-foreground/40" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-muted-foreground/60" />
      </span>
    );
  }
  if (status === 'connected') {
    return (
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
      </span>
    );
  }
  return <span className="inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />;
}

export function SystemStatus() {
  // @ts-expect-error tRPC v10 + TanStack Query v5 peer dep mismatch — works at runtime
  const { data, isLoading, isError } = trpc.system.useQuery(undefined, {
    refetchInterval: 10_000,
    retry: 1,
  });

  return (
    <div className="w-full rounded-lg border bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          System Status
        </h2>
        {data && (
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            live
          </span>
        )}
        {isError && (
          <span className="rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-600 dark:text-red-400">
            offline
          </span>
        )}
        {isLoading && (
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            checking...
          </span>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Backend API</span>
          <span className="flex items-center gap-2">
            <StatusDot status={isLoading ? 'pending' : isError ? 'disconnected' : 'connected'} />
            <span>{isLoading ? 'checking' : isError ? 'disconnected' : 'connected'}</span>
          </span>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">PostgreSQL</span>
          <span className="flex items-center gap-2">
            <StatusDot
              status={
                isLoading
                  ? 'pending'
                  : data?.services.database === 'connected'
                    ? 'connected'
                    : 'disconnected'
              }
            />
            <span>{isLoading ? 'checking' : (data?.services.database ?? 'disconnected')}</span>
          </span>
        </div>

        {data && (
          <>
            <div className="my-3 border-t" />

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Uptime</span>
              <span>{formatUptime(data.uptime)}</span>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Environment</span>
              <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
                {data.environment}
              </span>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Node</span>
              <span className="font-mono text-xs">{data.node}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
