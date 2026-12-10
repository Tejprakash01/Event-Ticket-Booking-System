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
          // Decorative watermark across the ticket body (the stub's text says the
          // same, so screen readers skip it). Faint enough to sit over text at any width.
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 bottom-24 grid place-items-center sm:bottom-0 sm:right-(--stub-w)"
          >
            <span
              data-stamp={stamp}
              className="rotate-[-10deg] rounded-lg border-[3px] border-danger px-3 py-1 font-mono text-2xl font-bold uppercase tracking-[0.2em] text-danger opacity-25 before:content-[attr(data-stamp)] sm:text-3xl"
            />
          </span>
        )}

        <div className="flex flex-1 gap-4 p-5 sm:gap-5 sm:p-6">
          <div className="flex w-14 shrink-0 flex-col items-center self-start rounded-2xl bg-surface-2 py-2 text-center sm:w-16 sm:py-2.5">
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-accent">
              {when.month}
            </span>
            <span className="font-display text-2xl font-extrabold leading-none sm:text-3xl">
              {when.day}
            </span>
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
              className="mt-2 break-words font-display text-xl font-bold leading-tight sm:text-2xl text-balance"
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

        <div className="flex h-24 flex-row items-center justify-between gap-3 px-5 sm:h-auto sm:w-(--stub-w) sm:flex-col sm:items-stretch sm:justify-center sm:px-6 sm:py-6">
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
  'h-11 shrink-0 whitespace-nowrap rounded-full bg-accent-gradient px-5 text-sm font-bold text-on-accent transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-2 disabled:text-muted';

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
            <p className="font-mono text-xl font-bold sm:text-2xl">{formatPrice(event.price)}</p>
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
