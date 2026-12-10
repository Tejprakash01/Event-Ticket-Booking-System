import { useId, type ReactNode } from 'react';
import { availability } from '../lib/events';
import { categoryLabel, dateParts, formatPrice, seatsLeft } from '../lib/format';
import type { EventItem } from '../lib/types';

interface TicketCardProps {
  event: EventItem;
  /** Contents of the tear-off stub (price and action). */
  stub: ReactNode;
  /** Optional rubber-stamp label across the ticket, e.g. "Sold out". */
  stamp?: string;
  /** Extra details under the venue line. */
  children?: ReactNode;
  muted?: boolean;
}

/**
 * An event drawn as a ticket: details on the left and a perforated stub on
 * the right (below on small screens). Named by the event for screen readers.
 */
export function TicketCard({ event, stub, stamp, children, muted = false }: TicketCardProps) {
  const titleId = useId();
  const when = dateParts(event.startsAt);

  return (
    <div
      className={`ticket-drop transition duration-300 ${muted ? 'opacity-75' : 'hover:-translate-y-0.5'}`}
    >
      <article
        aria-labelledby={titleId}
        className="ticket-shape relative flex flex-col rounded-3xl bg-surface sm:flex-row"
      >
        {stamp && (
          // Decorative: the same fact is in the stub's text, so screen readers skip it.
          <span
            aria-hidden="true"
            data-stamp={stamp}
            className="pointer-events-none absolute right-6 top-5 hidden sm:block rotate-[-8deg] rounded-md border-2 border-danger px-2 py-0.5 font-mono text-sm font-bold uppercase tracking-widest text-danger opacity-80 before:content-[attr(data-stamp)] sm:right-66"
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

        <div className="flex h-24 flex-row items-center justify-between gap-4 px-6 sm:h-auto sm:w-64 sm:py-6 sm:flex-col sm:items-stretch sm:justify-center">
          {stub}
        </div>
      </article>
    </div>
  );
}

/** The dashed tear line between body and stub; the notches come from ticket-shape. */
function Perforation() {
  return (
    <div
      aria-hidden="true"
      className="mx-6 border-t-2 border-dashed border-line sm:mx-0 sm:my-6 sm:border-l-2 sm:border-t-0"
    />
  );
}

const bookButton =
  'rounded-full bg-accent-gradient px-5 py-2.5 text-sm font-bold text-on-accent transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-2 disabled:text-muted';

/** A bookable event on the dashboard: price, seats left and the Book button. */
export function EventTicket({
  event,
  onBook,
}: {
  event: EventItem;
  onBook: (event: EventItem) => void;
}) {
  const { bookable, reason } = availability(event);
  const lowStock = bookable && event.seatsAvailable <= 10;

  return (
    <TicketCard
      event={event}
      stamp={reason === 'SOLD_OUT' ? 'Sold out' : undefined}
      stub={
        <>
          <div>
            <p className="font-mono text-2xl font-bold">{formatPrice(event.price)}</p>
            <p className={`text-sm ${lowStock ? 'font-semibold text-accent' : 'text-muted'}`}>
              {seatsLeft(event.seatsAvailable)}
            </p>
          </div>
          <button
            type="button"
            disabled={!bookable}
            onClick={() => onBook(event)}
            className={bookButton}
          >
            {reason === 'SOLD_OUT'
              ? 'Sold out'
              : reason === 'STARTED'
                ? 'Event started'
                : 'Book tickets'}
          </button>
        </>
      }
    />
  );
}
