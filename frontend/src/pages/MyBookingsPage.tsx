import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Dialog } from '../components/Dialog';
import { TicketCard } from '../components/TicketCard';
import { useToast } from '../components/Toast';
import { Alert, Button, EmptyState, LoadError, Loading } from '../components/ui';
import { errorMessage } from '../lib/api';
import { groupBookings, isCancellable } from '../lib/bookings';
import { formatDateTime, formatPrice } from '../lib/format';
import type { Booking } from '../lib/types';
import { useAsync } from '../lib/useAsync';

const plural = (count: number) => `${count} ${count === 1 ? 'ticket' : 'tickets'}`;

export function MyBookingsPage() {
  const { api } = useAuth();
  const bookings = useAsync(
    () => api.get<{ bookings: Booking[] }>('/api/bookings/me').then((body) => body.bookings),
    [],
  );
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const { notify } = useToast();

  const onCancelled = (updated: Booking) => {
    bookings.setData((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    setCancelling(null);
    notify(`Booking for ${updated.event.name} cancelled. Your seats are released.`);
  };

  return (
    <>
      <header className="mb-6 sm:mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent sm:text-sm">
          Your wallet
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
          My bookings
        </h1>
      </header>

      {bookings.error && bookings.data === undefined ? (
        <LoadError message={bookings.error} onRetry={bookings.reload} />
      ) : bookings.data === undefined ? (
        <Loading label="Loading your bookings…" />
      ) : bookings.data.length === 0 ? (
        <EmptyState title="No bookings yet">
          <p>Your tickets will show up here.</p>
          <Link to="/" className="mt-4 inline-block font-semibold text-accent hover:underline">
            Browse events
          </Link>
        </EmptyState>
      ) : (
        <BookingSections bookings={bookings.data} onCancel={setCancelling} />
      )}

      {cancelling && (
        <CancelDialog
          booking={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={onCancelled}
        />
      )}
    </>
  );
}

function BookingSections({
  bookings,
  onCancel,
}: {
  bookings: Booking[];
  onCancel: (booking: Booking) => void;
}) {
  const { upcoming, history } = groupBookings(bookings);
  return (
    <div className="flex flex-col gap-12">
      <BookingSection title="Upcoming" bookings={upcoming} onCancel={onCancel}>
        Nothing coming up.{' '}
        <Link to="/" className="font-semibold text-accent hover:underline">
          Find your next event
        </Link>
      </BookingSection>
      {history.length > 0 && (
        <BookingSection title="Past & cancelled" bookings={history} onCancel={onCancel} />
      )}
    </div>
  );
}

function BookingSection({
  title,
  bookings,
  onCancel,
  children,
}: {
  title: string;
  bookings: Booking[];
  onCancel: (booking: Booking) => void;
  children?: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-4 font-display text-2xl font-bold">
        {title}{' '}
        <span className="font-mono text-base font-normal text-muted">({bookings.length})</span>
      </h2>
      {bookings.length === 0 ? (
        <p className="text-muted">{children}</p>
      ) : (
        <ul className="grid gap-4 sm:gap-5 2xl:grid-cols-2">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <BookingTicket booking={booking} onCancel={onCancel} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BookingTicket({
  booking,
  onCancel,
}: {
  booking: Booking;
  onCancel: (booking: Booking) => void;
}) {
  const cancelled = booking.status === 'CANCELLED';
  const cancellable = isCancellable(booking);

  return (
    <TicketCard
      event={booking.event}
      stamp={cancelled ? 'Cancelled' : undefined}
      muted={!cancellable}
      stub={
        <>
          <div>
            <p className="font-mono text-xl font-bold sm:text-2xl">
              {formatPrice(booking.totalPrice)}
            </p>
            <p className="text-sm text-muted">
              {plural(booking.tickets)} × {formatPrice(booking.unitPrice)}
            </p>
          </div>
          {cancellable ? (
            // Short visible label on phones; the accessible name is always "Cancel booking".
            <Button
              variant="danger"
              aria-label="Cancel booking"
              className="h-11 shrink-0"
              onClick={() => onCancel(booking)}
            >
              {/* One inline run so the flex gap doesn't widen the word space. */}
              <span>
                Cancel<span className="max-sm:hidden"> booking</span>
              </span>
            </Button>
          ) : (
            <p className="text-sm text-muted">
              {cancelled ? 'Seats released' : 'Event has started'}
            </p>
          )}
        </>
      }
    >
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span
          className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold uppercase tracking-wider ${
            cancelled ? 'bg-danger/15 text-danger' : 'bg-success/15 text-success'
          }`}
        >
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </span>
        <span className="text-muted">Booked {formatDateTime(booking.bookedAt)}</span>
      </p>
    </TicketCard>
  );
}

function CancelDialog({
  booking,
  onClose,
  onCancelled,
}: {
  booking: Booking;
  onClose: () => void;
  onCancelled: (booking: Booking) => void;
}) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await api.post<{ booking: Booking }>(`/api/bookings/${booking.id}/cancel`);
      onCancelled(result.booking);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Cancel this booking?" onClose={onClose}>
      <div className="flex flex-col gap-6">
        {error && <Alert>{error}</Alert>}
        <p className="text-muted">
          You&apos;re cancelling <strong className="text-ink">{plural(booking.tickets)}</strong> for{' '}
          <strong className="text-ink">{booking.event.name}</strong>. The seats go back on sale and
          this can&apos;t be undone.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row-reverse [&_button]:h-12 sm:[&_button]:h-auto">
          <Button variant="danger" busy={busy} onClick={confirm} className="flex-1">
            Yes, cancel booking
          </Button>
          <Button variant="secondary" data-autofocus onClick={onClose} className="flex-1">
            Keep booking
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
