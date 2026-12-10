import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errorResponse, fakeApi, jsonResponse } from '../test/fakeApi';
import { aBooking, anEvent, signIn } from '../test/fixtures';
import { renderApp } from '../test/renderApp';
import { toasts } from '../test/toasts';

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

const upcoming = aBooking({
  id: 'b1',
  tickets: 3,
  unitPrice: 49.5,
  totalPrice: 148.5,
  event: anEvent({ name: 'Neon Nights Live', startsAt: inDays(5) }),
});
const cancelled = aBooking({
  id: 'b2',
  status: 'CANCELLED',
  cancelledAt: new Date().toISOString(),
  event: anEvent({ id: 'e2', name: 'Quiet Evening', startsAt: inDays(8) }),
});
const past = aBooking({
  id: 'b3',
  event: anEvent({ id: 'e3', name: 'Last Week Gig', startsAt: inDays(-7) }),
});

const booking = (name: string) => screen.getByRole('article', { name });

describe('my bookings', () => {
  beforeEach(() => signIn());

  it('lists upcoming bookings separately from past and cancelled ones', async () => {
    fakeApi({
      'GET /api/bookings/me': jsonResponse(200, { bookings: [upcoming, cancelled, past] }),
    });
    renderApp('/bookings');

    expect(screen.getByRole('status')).toHaveTextContent(/loading your bookings/i);
    const upcomingList = await screen.findByRole('region', { name: /upcoming/i });
    const history = screen.getByRole('region', { name: /past & cancelled/i });

    const ticket = within(upcomingList).getByRole('article', { name: 'Neon Nights Live' });
    expect(within(ticket).getByText(/3 tickets/i)).toBeInTheDocument();
    expect(within(ticket).getByText('₹148.50')).toBeInTheDocument();
    expect(within(ticket).getByText(/confirmed/i)).toBeInTheDocument();
    expect(within(history).getByRole('article', { name: 'Quiet Evening' })).toBeInTheDocument();
    expect(within(history).getByRole('article', { name: 'Last Week Gig' })).toBeInTheDocument();
  });

  it('offers Cancel only on confirmed bookings for events not yet started', async () => {
    fakeApi({
      'GET /api/bookings/me': jsonResponse(200, { bookings: [upcoming, cancelled, past] }),
    });
    renderApp('/bookings');
    await screen.findByRole('article', { name: 'Neon Nights Live' });

    expect(
      within(booking('Neon Nights Live')).getByRole('button', { name: /cancel booking/i }),
    ).toBeEnabled();
    expect(within(booking('Quiet Evening')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(booking('Quiet Evening')).getByText(/^cancelled$/i)).toBeInTheDocument();
    expect(within(booking('Last Week Gig')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(booking('Last Week Gig')).getByText(/event has started/i)).toBeInTheDocument();
  });

  it('cancels after confirmation and shows the booking as cancelled', async () => {
    const api = fakeApi({
      'GET /api/bookings/me': jsonResponse(200, { bookings: [upcoming] }),
      'POST /api/bookings/b1/cancel': jsonResponse(200, {
        booking: { ...upcoming, status: 'CANCELLED', cancelledAt: new Date().toISOString() },
      }),
    });
    renderApp('/bookings');
    await userEvent.click(
      within(await screen.findByRole('article', { name: 'Neon Nights Live' })).getByRole('button', {
        name: /cancel booking/i,
      }),
    );

    const dialog = screen.getByRole('dialog', { name: /cancel this booking/i });
    expect(dialog).toHaveTextContent(/3 tickets/i);
    await userEvent.click(within(dialog).getByRole('button', { name: /yes, cancel/i }));

    const history = await screen.findByRole('region', { name: /past & cancelled/i });
    expect(within(history).getByRole('article', { name: 'Neon Nights Live' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.callsTo('POST', '/api/bookings/b1/cancel')).toHaveLength(1);
    expect(toasts().getByText(/booking for neon nights live cancelled/i)).toBeInTheDocument();
  });

  it('can back out of cancelling without calling the API', async () => {
    const api = fakeApi({ 'GET /api/bookings/me': jsonResponse(200, { bookings: [upcoming] }) });
    renderApp('/bookings');
    await userEvent.click(
      within(await screen.findByRole('article', { name: 'Neon Nights Live' })).getByRole('button', {
        name: /cancel booking/i,
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: /keep booking/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(api.callsTo('POST', '/api/bookings/b1/cancel')).toHaveLength(0);
  });

  it('shows why the server refused to cancel', async () => {
    fakeApi({
      'GET /api/bookings/me': jsonResponse(200, { bookings: [upcoming] }),
      'POST /api/bookings/b1/cancel': errorResponse(
        409,
        'BOOKING_ALREADY_CANCELLED',
        'This booking has already been cancelled',
      ),
    });
    renderApp('/bookings');
    await userEvent.click(
      within(await screen.findByRole('article', { name: 'Neon Nights Live' })).getByRole('button', {
        name: /cancel booking/i,
      }),
    );
    const dialog = screen.getByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: /yes, cancel/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already been cancelled/i);
  });

  it('has an empty state that points to the events', async () => {
    fakeApi({ 'GET /api/bookings/me': jsonResponse(200, { bookings: [] }) });
    renderApp('/bookings');

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/');
  });

  it('shows load errors with a retry', async () => {
    let calls = 0;
    fakeApi({
      'GET /api/bookings/me': () =>
        ++calls === 1
          ? errorResponse(500, 'INTERNAL_ERROR', 'Something went wrong')
          : jsonResponse(200, { bookings: [upcoming] }),
    });
    renderApp('/bookings');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('article', { name: 'Neon Nights Live' })).toBeInTheDocument();
  });
});
