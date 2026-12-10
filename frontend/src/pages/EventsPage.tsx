import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { BookingDialog } from '../components/BookingDialog';
import { SearchPanel } from '../components/SearchPanel';
import { EventTicket } from '../components/TicketCard';
import { Alert, EmptyState, LoadError, Loading } from '../components/ui';
import { buildSearchQuery, emptyFilters, type SearchFilters } from '../lib/events';
import type { Booking, EventItem } from '../lib/types';
import { useAsync } from '../lib/useAsync';

export function EventsPage() {
  const { api } = useAuth();
  const [filters, setFilters] = useState<SearchFilters>(emptyFilters);
  const [booking, setBooking] = useState<EventItem | null>(null);
  const query = buildSearchQuery(filters);
  const events = useAsync(
    () =>
      api
        .get<{ events: EventItem[] }>(query ? `/api/events/search?${query}` : '/api/events')
        .then((body) => body.events),
    [query],
  );

  // The booking response carries the event's new seat count; show it at once.
  const onBooked = ({ event }: Booking) =>
    events.setData((list) => list.map((item) => (item.id === event.id ? event : item)));

  return (
    <>
      <header className="mb-6 sm:mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent sm:text-sm">
          Live & upcoming
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
          Upcoming <span className="text-accent-gradient">events</span>
        </h1>
      </header>

      <SearchPanel onSearch={setFilters} />

      <section aria-label="Events" aria-busy={events.loading} className="mt-8">
        {events.error && events.data === undefined ? (
          <LoadError message={events.error} onRetry={events.reload} />
        ) : events.data === undefined ? (
          <Loading label="Loading events…" />
        ) : (
          <>
            {events.error && <Alert>{events.error}</Alert>}
            <EventList events={events.data} filtered={query !== ''} onBook={setBooking} />
          </>
        )}
      </section>

      {booking && (
        <BookingDialog event={booking} onClose={() => setBooking(null)} onBooked={onBooked} />
      )}
    </>
  );
}

interface EventListProps {
  events: EventItem[];
  filtered: boolean;
  onBook: (event: EventItem) => void;
}

function EventList({ events, filtered, onBook }: EventListProps) {
  if (events.length === 0) {
    return filtered ? (
      <EmptyState title="No events match your filters">
        Try a wider date range or clear the filters.
      </EmptyState>
    ) : (
      <EmptyState title="No upcoming events yet">
        New shows are added all the time. Check back soon.
      </EmptyState>
    );
  }
  return (
    <>
      <p className="mb-4 text-sm text-muted">
        {events.length} {events.length === 1 ? 'event' : 'events'}
      </p>
      <ul className="grid gap-4 sm:gap-5 2xl:grid-cols-2">
        {events.map((event) => (
          <li key={event.id}>
            <EventTicket event={event} onBook={onBook} />
          </li>
        ))}
      </ul>
    </>
  );
}
