import { useId, type ReactNode } from 'react';
import { availability } from '../lib/events';
import { categoryLabel, dateParts, formatPrice, seatsLeft } from '../lib/format';
import type { EventItem } from '../lib/types';

interface TicketCardProps {
  event: EventItem;
  /** The stub's call to action; defaults to the Book button. */
  action?: ReactNode;
  onBook?: (event: EventItem) => void;
  /** Extra line under the venue (e.g. booking details). */
  children?: ReactNode;
}

/**
 * An event drawn as a ticket: details on the left, a perforated tear-off
 * stub on the right (below on small screens) with price, seats and action.
 */
export function TicketCard({ event, action, onBook, children }: TicketCardProps) {
  const titleId = useId();
  const { bookable, reason } = availability(event);
  const when = dateParts(event.startsAt);
  const lowStock = bookable && event.seatsAvailable <= 10;

  return (
    <article
      aria-labelledby={titleId}
      className="relative flex flex-col rounded-3xl bg-surface shadow-ticket transition duration-300 hover:-translate-y-0.5 sm:flex-row"
    >
      {reason === 'SOLD_OUT' && (
        // Decorative: the disabled "Sold out" button already says this to assistive tech.
        <span
          aria-hidden="true"
          data-stamp="Sold out"
          className="pointer-events-none absolute right-6 top-5 rotate-[-8deg] rounded-md border-2 border-danger px-2 py-0.5 font-mono text-sm font-bold uppercase tracking-widest text-danger opacity-80 before:content-[attr(data-stamp)] sm:right-64"
        />
      )}

      <div className="flex flex-1 gap-5 p-6">
        <div className="flex w-16 shrink-0 flex-col items-center rounded-2xl bg-surface-2 py-2.5 text-center">
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-accent">
            {when.month}
          </span>
          <span className="font-display text-3xl font-extrabold leading-none">{when.day}</span>
          <span className="mt-1 text-xs text-muted">{when.weekday}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accent-gradient px-2.5 py-0.5 text-xs font-semibold text-on-accent">
              {categoryLabel(event.category)}
            </span>
            <span className="font-mono text-xs tracking-wider text-muted">{event.code}</span>
          </div>
          <h3
            id={titleId}
            className="mt-2 font-display text-2xl font-bold leading-tight text-balance"
          >
            {event.name}
          </h3>
          <p className="mt-1 text-muted">
            <span>{event.venue}</span>
            <span aria-hidden="true"> · </span>
            <span>{when.time}</span>
          </p>
          {children}
        </div>
      </div>

      <Perforation />

      <div className="flex flex-row items-center justify-between gap-4 p-6 sm:w-60 sm:flex-col sm:items-stretch sm:justify-center">
        <div>
          <p className="font-mono text-2xl font-bold">{formatPrice(event.price)}</p>
          <p className={`text-sm ${lowStock ? 'font-semibold text-accent' : 'text-muted'}`}>
            {seatsLeft(event.seatsAvailable)}
          </p>
        </div>
        {action ?? (
          <button
            type="button"
            disabled={!bookable}
            onClick={() => onBook?.(event)}
            className="rounded-full bg-accent-gradient px-5 py-2.5 text-sm font-bold text-on-accent transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-2 disabled:text-muted"
          >
            {reason === 'SOLD_OUT'
              ? 'Sold out'
              : reason === 'STARTED'
                ? 'Event started'
                : 'Book tickets'}
          </button>
        )}
      </div>
    </article>
  );
}

/** The tear line between body and stub, with notches punched out at both ends. */
function Perforation() {
  const notch = 'absolute size-6 rounded-full bg-bg';
  return (
    <div
      aria-hidden="true"
      className="relative mx-6 border-t-2 border-dashed border-line sm:mx-0 sm:my-6 sm:border-l-2 sm:border-t-0"
    >
      <span className={`${notch} -left-9 -top-3 sm:-left-3 sm:-top-9`} />
      <span
        className={`${notch} -right-9 -top-3 sm:-bottom-9 sm:-left-3 sm:right-auto sm:top-auto`}
      />
    </div>
  );
}
