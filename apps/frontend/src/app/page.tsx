import { SystemStatus } from '@/components/system-status';
import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 md:p-24">
      <div className="z-10 w-full max-w-2xl">
        <div className="mb-10 text-center">
          <a
            href="https://nanosudo.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block transition-opacity hover:opacity-80"
          >
            <h1 className="text-5xl md:text-6xl font-bold tracking-tight">NANO SUDO</h1>
          </a>
          <p className="mt-3 text-muted-foreground">Production-ready starter template</p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <Link
              href="/sign-in"
              className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              Sign In
            </Link>
            <Link
              href="/sign-up"
              className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
            >
              Sign Up
            </Link>
          </div>
        </div>

        <SystemStatus />

        <div className="mt-8 grid grid-cols-2 gap-3">
          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 className="text-sm font-semibold">Next.js 14</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              App Router, React 18, Tailwind, shadcn/ui
            </p>
          </div>

          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 className="text-sm font-semibold">NestJS</h2>
            <p className="mt-1 text-xs text-muted-foreground">Prisma, PostgreSQL, Lucia auth</p>
          </div>

          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 className="text-sm font-semibold">Docker</h2>
            <p className="mt-1 text-xs text-muted-foreground">Multi-stage builds, nginx, compose</p>
          </div>

          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 className="text-sm font-semibold">tRPC</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              End-to-end type safety, TanStack Query
            </p>
          </div>
        </div>

        <div className="mt-10 text-center text-sm text-muted-foreground">
          Built by{' '}
          <a
            href="https://nanosudo.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4 hover:text-foreground"
          >
            NANO SUDO
          </a>
        </div>
      </div>
    </main>
  );
}
