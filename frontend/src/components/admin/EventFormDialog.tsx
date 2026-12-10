import { useAuth } from '../../auth/AuthContext';
import {
  blankEventForm,
  toCreateBody,
  toFormValues,
  toUpdateBody,
  validateEventForm,
} from '../../lib/eventForm';
import { categoryLabel } from '../../lib/format';
import { EVENT_CATEGORIES, type EventItem } from '../../lib/types';
import { FormError, useForm } from '../../lib/useForm';
import { Dialog } from '../Dialog';
import { Alert, Button, SelectField, TextField } from '../ui';

interface EventFormDialogProps {
  /** The event to edit; omit to create a new one. */
  event?: EventItem;
  onClose: () => void;
  onSaved: (event: EventItem) => void;
}

/** Create or edit an event. Seats are only set on create; later use Add seats. */
export function EventFormDialog({ event, onClose, onSaved }: EventFormDialogProps) {
  const { api } = useAuth();
  const original = event ? toFormValues(event) : blankEventForm;

  const form = useForm({
    initial: original,
    validate: (values) =>
      validateEventForm(values, event ? { mode: 'edit', original } : { mode: 'create' }),
    submit: async (values) => {
      if (!event) {
        const result = await api.post<{ event: EventItem }>('/api/events', toCreateBody(values));
        onSaved(result.event);
        return;
      }
      const changes = toUpdateBody(values, original);
      if (Object.keys(changes).length === 0) throw new FormError('Nothing has changed yet.');
      const result = await api.put<{ event: EventItem }>(`/api/events/${event.id}`, changes);
      onSaved(result.event);
    },
  });

  return (
    <Dialog title={event ? `Edit ${event.name}` : 'New event'} onClose={onClose}>
      <form noValidate onSubmit={form.onSubmit} className="grid gap-4 sm:grid-cols-2">
        {form.formError && (
          <div className="sm:col-span-2">
            <Alert>{form.formError}</Alert>
          </div>
        )}
        <TextField
          label="Code"
          data-autofocus
          autoCapitalize="characters"
          placeholder="ROCK-26"
          className="[&_input]:font-mono [&_input]:uppercase"
          {...form.field('code')}
        />
        <SelectField label="Category" {...form.field('category')}>
          <option value="" disabled>
            Choose…
          </option>
          {EVENT_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </SelectField>
        <TextField label="Name" className="sm:col-span-2" {...form.field('name')} />
        <TextField label="Venue" className="sm:col-span-2" {...form.field('venue')} />
        <TextField
          label="Starts at"
          type="datetime-local"
          className="sm:col-span-2"
          hint="Your local time"
          {...form.field('startsAt')}
        />
        <TextField
          label="Price (₹)"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          {...form.field('price')}
        />
        {event ? (
          <p className="self-end pb-3 text-sm text-muted">
            Seats change through bookings or <strong>Add seats</strong>.
          </p>
        ) : (
          <TextField
            label="Seats"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            {...form.field('seatsAvailable')}
          />
        )}
        <div className="sticky -bottom-[max(1.25rem,env(safe-area-inset-bottom))] -mx-5 mt-2 flex flex-row-reverse gap-3 border-t border-line bg-surface px-5 py-4 sm:static sm:col-span-2 sm:mx-0 sm:border-0 sm:p-0 [&_button]:h-12 sm:[&_button]:h-auto">
          <Button type="submit" busy={form.submitting} className="flex-1">
            {event ? 'Save changes' : 'Create event'}
          </Button>
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
