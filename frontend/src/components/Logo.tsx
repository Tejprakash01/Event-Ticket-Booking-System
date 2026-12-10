import { useId } from 'react';
import { Link } from 'react-router';

export function Logo({ className = '' }: { className?: string }) {
  // Unique per instance: a url(#id) pointing into a display:none copy renders nothing.
  const gradientId = useId();
  return (
    <Link
      to="/"
      className={`inline-flex h-10 items-center gap-2 font-display text-2xl font-extrabold tracking-tight ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 64 64" className="size-8">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent-from, #ff2d8a)" />
            <stop offset="1" stopColor="var(--accent-to, #ff7a1a)" />
          </linearGradient>
        </defs>
        <path fill={`url(#${gradientId})`} d="M8 14h48v12a6 6 0 0 0 0 12v12H8V38a6 6 0 0 0 0-12z" />
      </svg>
      Encore
    </Link>
  );
}
