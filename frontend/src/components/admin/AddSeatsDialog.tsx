import { useAuth } from '../../auth/AuthContext';
import type { EventItem } from '../../lib/types';
import { useForm } from '../../lib/useForm';
import { Dialog } from '../Dialog';
import { Alert, Button, TextField } from '../ui';

const MAX_SEATS = 1_000_000;

function seatsToAddError(raw: string): string | undefined {
  const seats = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(seats)) return 'Enter how many seats to add';
  if (!Number.isInteger(seats)) return 'Seats must be a whole number';
  if (seats < 1) return 'Add at least 1 seat';
  if (seats > MAX_SEATS) return `Seats must be at most ${MAX_SEATS}`;
  return undefined;
}

interface AddSeatsDialogProps {
  event: EventItem;
  onClose: () => void;
  /** Called with the updated event and how many seats were added. */
  onSaved: (event: EventItem, added: number) => void;
}

export function AddSeatsDialog({ event, onClose, onSaved }: AddSeatsDialogProps) {
  const { api } = useAuth();
  const form = useForm({
    initial: { seats: '' },
    validate: ({ seats }) => ({ seats: seatsToAddError(seats) }),
    submit: async ({ seats }) => {
      const result = await api.post<{ event: EventItem }>(`/api/events/${event.id}/add-seats`, {
        seats: Number(seats),
      });
      onSaved(result.event, Number(seats));
    },
  });

  return (
    <Dialog
      title={`Add seats to ${event.name}`}
      description={`${event.seatsAvailable.toLocaleString()} seats available now`}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.onSubmit} className="flex flex-col gap-5">
        {form.formError && <Alert>{form.formError}</Alert>}
        <TextField
          label="Seats to add"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          data-autofocus
          {...form.field('seats')}
        />
        <div className="flex flex-col gap-3 sm:flex-row-reverse [&_button]:h-12 sm:[&_button]:h-auto">
          <Button type="submit" busy={form.submitting} className="flex-1">
            Add seats
          </Button>
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
