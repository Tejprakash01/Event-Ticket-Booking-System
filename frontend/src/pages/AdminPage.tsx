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
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent sm:text-sm">
            Box office
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">
            Manage events
          </h1>
        </div>
        <Button
          className="h-12 w-full sm:h-auto sm:w-auto"
          onClick={() => setAction({ kind: 'create' })}
        >
          + New event
        </Button>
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

/**
 * A table from lg up (1024px); below that each row is a card, two per row on tablets; below that each row becomes a card. Explicit ARIA
 * roles keep it announced as a table even where CSS changes the display of
 * table elements (some browsers drop the semantics otherwise).
 */
function EventTable({
  events,
  onAction,
}: {
  events: EventItem[];
  onAction: (action: Action) => void;
}) {
  const cell = 'lg:px-4 lg:py-3 lg:align-middle';
  // Phones: a small caption above each value, from the cell's data-label.
  const labelled =
    'max-lg:before:mb-0.5 max-lg:before:block max-lg:before:font-mono max-lg:before:text-[0.68rem] max-lg:before:uppercase max-lg:before:tracking-wider max-lg:before:text-muted max-lg:before:content-[attr(data-label)]';
  const rowButton =
    'h-11 whitespace-nowrap rounded-full border border-line px-2 text-sm font-semibold transition hover:bg-surface-2 lg:h-9 lg:border-transparent';

  return (
    <div className="lg:overflow-x-auto lg:rounded-3xl lg:border lg:border-line lg:bg-surface">
      <table role="table" className="w-full text-left text-sm max-lg:block lg:min-w-[720px]">
        <caption className="sr-only">Upcoming events</caption>
        <thead
          role="rowgroup"
          className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted max-lg:hidden"
        >
          <tr role="row">
            <th role="columnheader" scope="col" className={cell}>
              Event
            </th>
            <th role="columnheader" scope="col" className={cell}>
              Starts
            </th>
            <th role="columnheader" scope="col" className={cell}>
              Category
            </th>
            <th role="columnheader" scope="col" className={`${cell} text-right`}>
              Price
            </th>
            <th role="columnheader" scope="col" className={`${cell} text-right`}>
              Seats
            </th>
            <th role="columnheader" scope="col" className={`${cell} text-right`}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className="max-lg:grid max-lg:gap-3 md:grid-cols-2 lg:divide-y lg:divide-line"
        >
          {events.map((event) => (
            <tr
              role="row"
              key={event.id}
              className="transition max-lg:grid max-lg:grid-cols-3 max-lg:gap-x-3 max-lg:gap-y-3 max-lg:rounded-2xl max-lg:border max-lg:border-line max-lg:bg-surface max-lg:p-4 lg:hover:bg-surface-2/50"
            >
              <th role="rowheader" scope="row" className={`${cell} font-normal max-lg:col-span-3`}>
                <span className="block text-base font-semibold text-ink lg:text-sm">
                  {event.name}
                </span>
                <span className="block font-mono text-xs text-muted">{event.code}</span>
                <span className="block text-xs text-muted">{event.venue}</span>
              </th>
              <td
                role="cell"
                data-label="Starts"
                className={`${cell} ${labelled} max-lg:col-span-3 lg:whitespace-nowrap`}
              >
                {formatDateTime(event.startsAt)}
              </td>
              <td role="cell" data-label="Category" className={`${cell} ${labelled}`}>
                {categoryLabel(event.category)}
              </td>
              <td
                role="cell"
                data-label="Price"
                className={`${cell} ${labelled} font-mono lg:text-right`}
              >
                {formatPrice(event.price)}
              </td>
              <td
                role="cell"
                data-label="Seats"
                className={`${cell} ${labelled} font-mono lg:text-right`}
              >
                {event.seatsAvailable.toLocaleString()}
              </td>
              <td
                role="cell"
                className={`${cell} max-lg:col-span-3 max-lg:grid max-lg:grid-cols-3 max-lg:gap-2 lg:whitespace-nowrap lg:text-right`}
              >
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
