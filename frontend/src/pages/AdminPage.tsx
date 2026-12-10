import { useState } from 'react';
import { AddSeatsDialog } from '../components/admin/AddSeatsDialog';
import { DeleteEventDialog } from '../components/admin/DeleteEventDialog';
import { EventFormDialog } from '../components/admin/EventFormDialog';
import { useAuth } from '../auth/AuthContext';
import { useToast } from '../components/Toast';
import { Button, EmptyState, LoadError, Loading } from '../components/ui';
import { categoryLabel, formatDateTime, formatPrice } from '../lib/format';
import type { EventItem } from '../lib/types';
import { useAsync } from '../lib/useAsync';

type Action = { kind: 'create' } | { kind: 'edit' | 'seats' | 'delete'; event: EventItem } | null;

const byStart = (a: EventItem, b: EventItem) => a.startsAt.localeCompare(b.startsAt);

export function AdminPage() {
  const { api } = useAuth();
  const events = useAsync(
    () => api.get<{ events: EventItem[] }>('/api/events').then((body) => body.events),
    [],
  );
  const [action, setAction] = useState<Action>(null);
  const { notify } = useToast();
  const close = () => setAction(null);

  const upsert = (saved: EventItem, message: string) => {
    events.setData((list) => [...list.filter((item) => item.id !== saved.id), saved].sort(byStart));
    close();
    notify(message);
  };
  const remove = (deleted: EventItem) => {
    events.setData((list) => list.filter((item) => item.id !== deleted.id));
    close();
    notify(`${deleted.name} deleted`);
  };

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-sm uppercase tracking-[0.3em] text-accent">Box office</p>
          <h1 className="mt-2 font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
            Manage events
          </h1>
        </div>
        <Button onClick={() => setAction({ kind: 'create' })}>+ New event</Button>
      </header>

      {events.error && events.data === undefined ? (
        <LoadError message={events.error} onRetry={events.reload} />
      ) : events.data === undefined ? (
        <Loading label="Loading events…" />
      ) : events.data.length === 0 ? (
        <EmptyState title="No upcoming events">Create one to open the box office.</EmptyState>
      ) : (
        <EventTable events={events.data} onAction={setAction} />
      )}

      {action?.kind === 'create' && (
        <EventFormDialog
          onClose={close}
          onSaved={(saved) => upsert(saved, `${saved.name} created`)}
        />
      )}
      {action?.kind === 'edit' && (
        <EventFormDialog
          event={action.event}
          onClose={close}
          onSaved={(saved) => upsert(saved, `${saved.name} updated`)}
        />
      )}
      {action?.kind === 'seats' && (
        <AddSeatsDialog
          event={action.event}
          onClose={close}
          onSaved={(saved, added) =>
            upsert(
              saved,
              `${added.toLocaleString()} ${added === 1 ? 'seat' : 'seats'} added to ${saved.name}`,
            )
          }
        />
      )}
      {action?.kind === 'delete' && (
        <DeleteEventDialog event={action.event} onClose={close} onDeleted={remove} />
      )}
    </>
  );
}

function EventTable({
  events,
  onAction,
}: {
  events: EventItem[];
  onAction: (action: Action) => void;
}) {
  const cell = 'px-4 py-3 align-middle';
  const rowButton = 'rounded-full px-3 py-1.5 text-sm font-semibold transition hover:bg-surface-2';

  return (
    <div className="overflow-x-auto rounded-3xl border border-line bg-surface">
      <table className="w-full min-w-[720px] text-left text-sm">
        <caption className="sr-only">Upcoming events</caption>
        <thead className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
          <tr>
            <th scope="col" className={cell}>
              Event
            </th>
            <th scope="col" className={cell}>
              Starts
            </th>
            <th scope="col" className={cell}>
              Category
            </th>
            <th scope="col" className={`${cell} text-right`}>
              Price
            </th>
            <th scope="col" className={`${cell} text-right`}>
              Seats
            </th>
            <th scope="col" className={`${cell} text-right`}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {events.map((event) => (
            <tr key={event.id} className="transition hover:bg-surface-2/50">
              <th scope="row" className={`${cell} font-normal`}>
                <span className="block font-semibold text-ink">{event.name}</span>
                <span className="block font-mono text-xs text-muted">{event.code}</span>
                <span className="block text-xs text-muted">{event.venue}</span>
              </th>
              <td className={`${cell} whitespace-nowrap`}>{formatDateTime(event.startsAt)}</td>
              <td className={cell}>{categoryLabel(event.category)}</td>
              <td className={`${cell} text-right font-mono`}>{formatPrice(event.price)}</td>
              <td className={`${cell} text-right font-mono`}>
                {event.seatsAvailable.toLocaleString()}
              </td>
              <td className={`${cell} whitespace-nowrap text-right`}>
                <button
                  type="button"
                  className={rowButton}
                  onClick={() => onAction({ kind: 'edit', event })}
                >
                  Edit<span className="sr-only"> {event.name}</span>
                </button>
                <button
                  type="button"
                  className={rowButton}
                  onClick={() => onAction({ kind: 'seats', event })}
                >
                  Add seats<span className="sr-only"> to {event.name}</span>
                </button>
                <button
                  type="button"
                  className={`${rowButton} text-danger`}
                  onClick={() => onAction({ kind: 'delete', event })}
                >
                  Delete<span className="sr-only"> {event.name}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
