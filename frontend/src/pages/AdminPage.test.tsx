import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errorResponse, fakeApi, jsonResponse } from '../test/fakeApi';
import { admin, anEvent, signIn } from '../test/fixtures';
import { renderApp } from '../test/renderApp';
import { toasts } from '../test/toasts';

const rock = anEvent({
  id: 'e1',
  code: 'ROCK-26',
  name: 'Neon Nights Live',
  venue: 'Harbour Arena',
  category: 'CONCERT',
  startsAt: '2027-03-20T14:00:00.000Z',
  price: 49.5,
  seatsAvailable: 120,
});

const row = (name: RegExp | string) => screen.getByRole('row', { name: new RegExp(name) });

/** Local "yyyy-mm-ddThh:mm" for a datetime-local input. */
function localInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function openAdmin(routes: Parameters<typeof fakeApi>[0] = {}) {
  signIn(admin);
  const api = fakeApi({ 'GET /api/events': jsonResponse(200, { events: [rock] }), ...routes });
  renderApp('/admin');
  await screen.findByRole('row', { name: /neon nights live/i });
  return api;
}

describe('admin: event list', () => {
  it('lists events with their code, date, price and seats', async () => {
    await openAdmin();

    expect(screen.getByRole('heading', { name: /manage events/i })).toBeInTheDocument();
    const neon = row('Neon Nights Live');
    expect(within(neon).getByText('ROCK-26')).toBeInTheDocument();
    expect(within(neon).getByText('₹49.50')).toBeInTheDocument();
    expect(within(neon).getByText('120')).toBeInTheDocument();
  });

  it('has an empty state', async () => {
    signIn(admin);
    fakeApi({ 'GET /api/events': jsonResponse(200, { events: [] }) });
    renderApp('/admin');

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });
});

describe('admin: creating an event', () => {
  async function fillForm(dialog: HTMLElement, startsAt: string) {
    await userEvent.type(within(dialog).getByLabelText(/code/i), 'jazz-27');
    await userEvent.type(within(dialog).getByLabelText(/^name/i), 'Late Night Jazz');
    await userEvent.type(within(dialog).getByLabelText(/venue/i), 'Blue Room');
    await userEvent.selectOptions(within(dialog).getByLabelText(/category/i), 'CONCERT');
    fireEvent.change(within(dialog).getByLabelText(/starts at/i), { target: { value: startsAt } });
    await userEvent.type(within(dialog).getByLabelText(/price/i), '25.5');
    await userEvent.type(within(dialog).getByLabelText(/seats/i), '80');
  }

  it('creates an event and adds it to the list', async () => {
    const created = anEvent({
      id: 'e2',
      code: 'JAZZ-27',
      name: 'Late Night Jazz',
      seatsAvailable: 80,
    });
    const api = await openAdmin({ 'POST /api/events': jsonResponse(201, { event: created }) });

    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });
    await fillForm(dialog, '2027-05-01T20:30');
    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('row', { name: /late night jazz/i })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toasts().getByText('Late Night Jazz created')).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/events')[0].body).toEqual({
      code: 'JAZZ-27',
      name: 'Late Night Jazz',
      venue: 'Blue Room',
      category: 'CONCERT',
      startsAt: new Date(2027, 4, 1, 20, 30).toISOString(),
      price: 25.5,
      seatsAvailable: 80,
    });
  });

  it('checks the form before sending', async () => {
    const api = await openAdmin();
    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });

    await userEvent.type(within(dialog).getByLabelText(/code/i), 'x');
    await userEvent.type(within(dialog).getByLabelText(/price/i), '9.999');
    await userEvent.type(within(dialog).getByLabelText(/seats/i), '2.5');
    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));

    expect(within(dialog).getByText(/3-20 letters, digits or dashes/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/name is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/venue is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/choose a category/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/choose when it starts/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/at most 2 decimal places/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/whole number/i)).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/events')).toHaveLength(0);
  });

  it('reports an event code that is already taken', async () => {
    await openAdmin({
      'POST /api/events': errorResponse(
        409,
        'EVENT_CODE_TAKEN',
        'An event with code JAZZ-27 already exists',
      ),
    });
    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });
    await fillForm(dialog, '2027-05-01T20:30');

    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already exists/i);
  });

  it('rejects a start time in the past before sending', async () => {
    const api = await openAdmin();
    await userEvent.click(screen.getByRole('button', { name: /new event/i }));
    const dialog = screen.getByRole('dialog', { name: /new event/i });
    await fillForm(dialog, '2020-01-01T10:00');

    await userEvent.click(within(dialog).getByRole('button', { name: /create event/i }));

    expect(within(dialog).getByText(/must be in the future/i)).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/events')).toHaveLength(0);
  });
});

describe('admin: editing an event', () => {
  it('opens prefilled and sends only the changed fields', async () => {
    const api = await openAdmin({
      'PUT /api/events/e1': ({ body }) =>
        jsonResponse(200, { event: { ...rock, ...(body as object) } }),
    });

    await userEvent.click(within(row('Neon Nights Live')).getByRole('button', { name: /edit/i }));
    const dialog = screen.getByRole('dialog', { name: /edit neon nights live/i });
    expect(within(dialog).getByLabelText(/code/i)).toHaveValue('ROCK-26');
    expect(within(dialog).getByLabelText(/venue/i)).toHaveValue('Harbour Arena');
    expect(within(dialog).getByLabelText(/starts at/i)).toHaveValue(localInput(rock.startsAt));
    expect(within(dialog).getByLabelText(/price/i)).toHaveValue(49.5);
    expect(within(dialog).queryByLabelText(/seats/i)).not.toBeInTheDocument();

    const name = within(dialog).getByLabelText(/^name/i);
    await userEvent.clear(name);
    await userEvent.type(name, 'Neon Nights: Encore');
    const price = within(dialog).getByLabelText(/price/i);
    await userEvent.clear(price);
    await userEvent.type(price, '60');
    await userEvent.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('row', { name: /neon nights: encore/i })).toBeInTheDocument();
    expect(toasts().getByText('Neon Nights: Encore updated')).toBeInTheDocument();
    expect(api.callsTo('PUT', '/api/events/e1')[0].body).toEqual({
      name: 'Neon Nights: Encore',
      price: 60,
    });
  });

  it('does not send a request when nothing changed', async () => {
    const api = await openAdmin();
    await userEvent.click(within(row('Neon Nights Live')).getByRole('button', { name: /edit/i }));
    const dialog = screen.getByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(within(dialog).getByRole('alert')).toHaveTextContent(/nothing has changed/i);
    expect(api.callsTo('PUT', '/api/events/e1')).toHaveLength(0);
  });
});

describe('admin: adding seats', () => {
  it('adds seats and shows the new total', async () => {
    const api = await openAdmin({
      'POST /api/events/e1/add-seats': jsonResponse(200, {
        event: { ...rock, seatsAvailable: 170 },
      }),
    });

    await userEvent.click(
      within(row('Neon Nights Live')).getByRole('button', { name: /add seats/i }),
    );
    const dialog = screen.getByRole('dialog', { name: /add seats to neon nights live/i });
    await userEvent.type(within(dialog).getByLabelText(/seats to add/i), '50');
    await userEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    expect(await within(row('Neon Nights Live')).findByText('170')).toBeInTheDocument();
    expect(toasts().getByText('50 seats added to Neon Nights Live')).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/events/e1/add-seats')[0].body).toEqual({ seats: 50 });
  });

  it.each([
    ['0', /at least 1/i],
    ['2.5', /whole number/i],
  ])('rejects %s seats without calling the API', async (value, message) => {
    const api = await openAdmin();
    await userEvent.click(
      within(row('Neon Nights Live')).getByRole('button', { name: /add seats/i }),
    );
    const dialog = screen.getByRole('dialog');

    await userEvent.type(within(dialog).getByLabelText(/seats to add/i), value);
    await userEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    expect(within(dialog).getByText(message)).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/events/e1/add-seats')).toHaveLength(0);
  });

  it('shows the seat limit message from the server', async () => {
    await openAdmin({
      'POST /api/events/e1/add-seats': errorResponse(
        409,
        'SEAT_LIMIT_EXCEEDED',
        'An event can have at most 1000000 seats available; 999880 more can be added',
      ),
    });
    await userEvent.click(
      within(row('Neon Nights Live')).getByRole('button', { name: /add seats/i }),
    );
    const dialog = screen.getByRole('dialog');

    await userEvent.type(within(dialog).getByLabelText(/seats to add/i), '999999');
    await userEvent.click(within(dialog).getByRole('button', { name: /^add seats$/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/at most 1000000 seats/i);
  });
});

describe('admin: deleting an event', () => {
  it('deletes after confirmation and removes the row', async () => {
    const api = await openAdmin({ 'DELETE /api/events/e1': jsonResponse(204) });

    await userEvent.click(within(row('Neon Nights Live')).getByRole('button', { name: /delete/i }));
    const dialog = screen.getByRole('dialog', { name: /delete neon nights live/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, delete/i }));

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
    expect(api.callsTo('DELETE', '/api/events/e1')).toHaveLength(1);
    expect(toasts().getByText('Neon Nights Live deleted')).toBeInTheDocument();
  });

  it('explains when an event with bookings cannot be deleted', async () => {
    await openAdmin({
      'DELETE /api/events/e1': errorResponse(
        409,
        'EVENT_HAS_BOOKINGS',
        'This event has 3 confirmed bookings; cancel them before deleting the event',
      ),
    });

    await userEvent.click(within(row('Neon Nights Live')).getByRole('button', { name: /delete/i }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, delete/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/3 confirmed bookings/i);
    expect(row('Neon Nights Live')).toBeInTheDocument();
  });
});
