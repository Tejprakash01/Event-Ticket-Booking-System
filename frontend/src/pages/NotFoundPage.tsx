import { Link } from 'react-router';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';

export function NotFoundPage() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden px-5 py-4 sm:px-8 sm:py-6">
      <div
        aria-hidden="true"
        className="bg-accent-gradient absolute -bottom-40 left-1/2 -z-10 size-[28rem] -translate-x-1/2 rounded-full opacity-20 blur-3xl"
      />
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <main id="main" className="grid flex-1 place-items-center py-12 text-center">
        <div className="max-w-xl">
          <p
            aria-hidden="true"
            className="font-display text-[7rem] font-extrabold leading-none text-accent-gradient sm:text-[10rem]"
          >
            404
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-balance sm:text-5xl">
            This show doesn&apos;t exist.
          </h1>
          <p className="mt-4 text-muted">
            The page may have moved, or the link is missing a letter.
          </p>
          <Link
            to="/"
            className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-accent-gradient px-6 text-sm font-bold text-on-accent transition hover:brightness-110"
          >
            Back to events
          </Link>
        </div>
      </main>
    </div>
  );
}
