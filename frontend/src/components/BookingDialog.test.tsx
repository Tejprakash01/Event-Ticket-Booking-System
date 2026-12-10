import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errorResponse, fakeApi, jsonResponse } from '../test/fakeApi';
import { aBooking, anEvent, signIn } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

const event = anEvent({ id: 'e1', name: 'Neon Nights Live', price: 49.5, seatsAvailable: 5 });

async function openDialog() {
  const ticket = await screen.findByRole('article', { name: 'Neon Nights Live' });
  await userEvent.click(within(ticket).getByRole('button', { name: /book tickets/i }));
  return screen.getByRole('dialog', { name: /book neon nights live/i });
}

function setup(book: Parameters<typeof fakeApi>[0][string]) {
  return fakeApi({
    'GET /api/events': jsonResponse(200, { events: [event] }),
    'POST /api/events/e1/book': book,
  });
}

describe('booking tickets', () => {
  beforeEach(() => signIn());

  it('opens with one ticket selected, focused, and the total shown', async () => {
    setup(jsonResponse(201, {}));
    renderApp('/');

    const dialog = await openDialog();

    const quantity = within(dialog).getByLabelText(/tickets/i);
    expect(quantity).toHaveValue(1);
    expect(quantity).toHaveFocus();
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('₹49.50');
  });

  it('adjusts the quantity with the stepper, capped at the seats left', async () => {
    setup(jsonResponse(201, {}));
    renderApp('/');
    const dialog = await openDialog();
    const more = within(dialog).getByRole('button', { name: /add a ticket/i });
    const fewer = within(dialog).getByRole('button', { name: /remove a ticket/i });

    expect(fewer).toBeDisabled();
    for (let i = 0; i < 4; i++) await userEvent.click(more);

    expect(within(dialog).getByLabelText(/tickets/i)).toHaveValue(5);
    expect(more).toBeDisabled();
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('₹247.50');
  });

  it.each([
    ['0', /at least 1 ticket/i],
    ['1.5', /whole number/i],
    ['6', /only 5 seats are left/i],
  ])('rejects %s tickets without calling the API', async (value, message) => {
    const api = setup(jsonResponse(201, {}));
    renderApp('/');
    const dialog = await openDialog();
    const quantity = within(dialog).getByLabelText(/tickets/i);

    await userEvent.clear(quantity);
    await userEvent.type(quantity, value);
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(within(dialog).getByText(message)).toBeInTheDocument();
    expect(quantity).toHaveAttribute('aria-invalid', 'true');
    expect(api.callsTo('POST', '/api/events/e1/book')).toHaveLength(0);
  });

  it('books, confirms, and updates the seats left on the ticket', async () => {
    const api = setup(
      jsonResponse(201, {
        booking: aBooking({ tickets: 2, totalPrice: 99, event: { ...event, seatsAvailable: 3 } }),
      }),
    );
    renderApp('/');
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: /add a ticket/i }));
    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(
      await within(dialog).findByRole('heading', { name: /you're going/i }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/2 tickets/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: /my bookings/i })).toHaveAttribute(
      'href',
      '/bookings',
    );
    expect(api.callsTo('POST', '/api/events/e1/book')[0].body).toEqual({ tickets: 2 });

    await userEvent.click(within(dialog).getByRole('button', { name: /done/i }));
    const ticket = screen.getByRole('article', { name: 'Neon Nights Live' });
    expect(within(ticket).getByText(/only 3 seats left/i)).toBeInTheDocument();
  });

  it('shows the reason when the server refuses the booking', async () => {
    setup(errorResponse(409, 'NOT_ENOUGH_SEATS', 'Only 1 seat is left for this event'));
    renderApp('/');
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Only 1 seat is left for this event',
    );
    expect(within(dialog).getByRole('button', { name: /confirm booking/i })).toBeEnabled();
  });

  it('closes on Escape and returns focus to the Book button', async () => {
    setup(jsonResponse(201, {}));
    renderApp('/');
    await openDialog();

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const ticket = screen.getByRole('article', { name: 'Neon Nights Live' });
    expect(within(ticket).getByRole('button', { name: /book tickets/i })).toHaveFocus();
  });

  it('keeps keyboard focus inside the dialog', async () => {
    setup(jsonResponse(201, {}));
    renderApp('/');
    const dialog = await openDialog();

    for (let i = 0; i < 8; i++) {
      await userEvent.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });
});
