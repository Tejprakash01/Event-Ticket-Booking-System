import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import { parseTicketCount, ticketTotal } from '../lib/tickets';
import type { Booking, EventItem } from '../lib/types';
import { Dialog } from './Dialog';
import { Alert, Button } from './ui';

interface BookingDialogProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}

export function BookingDialog({ event, onClose, onBooked }: BookingDialogProps) {
  const { api } = useAuth();
  const inputId = useId();
  const errorId = useId();
  const [raw, setRaw] = useState('1');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);

  const parsed = parseTicketCount(raw, event.seatsAvailable);
  const fieldError = touched ? parsed.error : undefined;
  const current = parsed.tickets ?? 0;

  const step = (delta: number) => {
    const base = parsed.tickets ?? 1;
    setRaw(String(Math.min(event.seatsAvailable, Math.max(1, base + delta))));
    setTouched(false);
    setServerError(null);
  };

  const submit = async (formEvent: FormEvent) => {
    formEvent.preventDefault();
    setTouched(true);
    if (parsed.tickets === undefined) return;
    setSubmitting(true);
    setServerError(null);
    try {
      const result = await api.post<{ booking: Booking }>(`/api/events/${event.id}/book`, {
        tickets: parsed.tickets,
      });
      setBooking(result.booking);
      onBooked(result.booking);
    } catch (error) {
      setServerError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (booking) {
    return (
      <Dialog title={`Book ${event.name}`} onClose={onClose}>
        <div className="text-center">
          <p aria-hidden="true" className="text-5xl">
            🎟️
          </p>
          <h3 className="mt-3 font-display text-3xl font-extrabold text-accent-gradient">
            You&apos;re going!
          </h3>
          <p className="mt-2 text-muted">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
            <span className="font-mono">{formatPrice(booking.totalPrice)}</span>
          </p>
          <p className="mt-1 text-sm text-muted">{formatDateTime(event.startsAt)}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse">
            <Button data-autofocus className="flex-1" onClick={onClose}>
              Done
            </Button>
            <Link
              to="/bookings"
              className="flex-1 rounded-full border border-line px-5 py-2.5 text-center text-sm font-semibold transition hover:border-accent hover:text-accent"
            >
              View my bookings
            </Link>
          </div>
        </div>
      </Dialog>
    );
  }

  const stepper =
    'grid size-11 place-items-center rounded-full border border-line text-xl font-bold transition hover:border-accent hover:text-accent disabled:opacity-40 disabled:hover:border-line disabled:hover:text-inherit';

  return (
    <Dialog
      title={`Book ${event.name}`}
      onClose={onClose}
      description={`${event.venue} · ${formatDateTime(event.startsAt)}`}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        {serverError && <Alert>{serverError}</Alert>}

        <div>
          <label htmlFor={inputId} className="text-sm font-medium">
            Tickets
          </label>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              className={stepper}
              aria-label="Remove a ticket"
              disabled={current <= 1}
              onClick={() => step(-1)}
            >
              −
            </button>
            <input
              id={inputId}
              data-autofocus
              type="number"
              inputMode="numeric"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={raw}
              onChange={(change) => {
                setRaw(change.target.value);
                setServerError(null);
              }}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? errorId : undefined}
              className="w-24 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-center font-mono text-xl font-bold focus:border-accent focus:outline-none aria-invalid:border-danger"
            />
            <button
              type="button"
              className={stepper}
              aria-label="Add a ticket"
              disabled={current >= event.seatsAvailable}
              onClick={() => step(1)}
            >
              +
            </button>
            <span className="ml-auto text-sm text-muted">
              {event.seatsAvailable.toLocaleString()} left
            </span>
          </div>
          {fieldError && (
            <p id={errorId} className="mt-2 text-sm text-danger">
              {fieldError}
            </p>
          )}
        </div>

        <div className="flex items-baseline justify-between border-t-2 border-dashed border-line pt-5">
          <span className="text-muted">
            {formatPrice(event.price)} × {parsed.tickets ?? '—'}
          </span>
          <span data-testid="booking-total" className="font-mono text-2xl font-bold">
            {parsed.tickets === undefined
              ? '—'
              : formatPrice(ticketTotal(event.price, parsed.tickets))}
          </span>
        </div>

        <Button type="submit" busy={submitting} className="py-3">
          Confirm booking
        </Button>
      </form>
    </Dialog>
  );
}
