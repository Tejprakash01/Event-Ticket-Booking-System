import type { ReactNode } from 'react';
import { ThemeToggle } from '../components/ThemeToggle';
import { Logo } from '../components/Logo';

/** Split screen for login/register: a bold poster panel beside the form. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#0c0a10] p-12 text-[#f6f0e8] lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="bg-accent-gradient absolute -right-32 -top-32 size-[28rem] rounded-full opacity-60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-[#7a1fff] opacity-30 blur-3xl"
        />
        <Logo className="relative text-[#f6f0e8]" />
        <div className="relative">
          <p className="font-mono text-sm uppercase tracking-[0.3em] text-[#ff9ccb]">
            Tonight · Tomorrow · All year
          </p>
          <p className="mt-4 font-display text-6xl font-extrabold leading-[0.95] xl:text-7xl">
            Get closer to the{' '}
            <span className="text-accent-gradient [--accent-from:#ff2d8a] [--accent-to:#ff7a1a]">
              stage.
            </span>
          </p>
          <p className="mt-6 max-w-md text-lg text-[#c9bfcf]">
            Concerts, conferences, sport and theatre. Pick your seats in seconds and keep every
            ticket in one place.
          </p>
        </div>
        <p className="relative font-mono text-xs text-[#8d8296]">ADMIT ONE · NO RE-ENTRY</p>
      </aside>

      <main
        id="main"
        className="relative isolate flex flex-col overflow-hidden px-5 py-4 sm:px-12 sm:py-6"
      >
        {/* Phones and tablets get a hint of the poster's glow instead of the full panel. */}
        <div
          aria-hidden="true"
          className="bg-accent-gradient absolute -right-24 -top-24 -z-10 size-72 rounded-full opacity-25 blur-3xl lg:hidden"
        />
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col pt-10 pb-6 sm:justify-center sm:py-10">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.3em] text-accent lg:hidden">
            Admit one · Live events
          </p>
          {children}
        </div>
      </main>
    </div>
  );
}
