import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="font-mono text-sm uppercase tracking-[0.3em] text-muted">Error 404</p>
        <h1 className="mt-3 font-display text-5xl font-extrabold">
          This show <span className="text-accent-gradient">doesn&apos;t exist.</span>
        </h1>
        <Link to="/" className="mt-8 inline-block font-semibold text-accent hover:underline">
          Back to events
        </Link>
      </div>
    </main>
  );
}
