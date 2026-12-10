import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errorResponse, fakeApi, jsonResponse } from '../test/fakeApi';
import { anEvent, signIn } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

function card(name: string) {
  return screen.getByRole('article', { name });
}

describe('events dashboard', () => {
  beforeEach(() => signIn());

  it('shows upcoming events as tickets with the key details', async () => {
    fakeApi({
      'GET /api/events': jsonResponse(200, {
        events: [
          anEvent({
            name: 'Neon Nights Live',
            code: 'ROCK-26',
            venue: 'Harbour Arena',
            price: 49.5,
            seatsAvailable: 120,
          }),
          anEvent({
            id: 'e2',
            name: 'Dev Summit',
            code: 'DEV-01',
            category: 'CONFERENCE',
            seatsAvailable: 1,
          }),
        ],
      }),
    });
    renderApp('/');

    expect(screen.getByRole('status')).toHaveTextContent(/loading events/i);
    const ticket = await screen.findByRole('article', { name: 'Neon Nights Live' });
    expect(within(ticket).getByText('ROCK-26')).toBeInTheDocument();
    expect(within(ticket).getByText('Harbour Arena')).toBeInTheDocument();
    expect(within(ticket).getByText('₹49.50')).toBeInTheDocument();
    expect(within(ticket).getByText(/120 seats left/i)).toBeInTheDocument();
    expect(within(ticket).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(card('Dev Summit')).getByText(/1 seat left/i)).toBeInTheDocument();
  });

  it('marks sold-out events and disables booking', async () => {
    fakeApi({
      'GET /api/events': jsonResponse(200, {
        events: [anEvent({ name: 'Full House', seatsAvailable: 0 })],
      }),
    });
    renderApp('/');

    const ticket = await screen.findByRole('article', { name: 'Full House' });
    expect(within(ticket).getByText(/sold out/i)).toBeInTheDocument();
    expect(within(ticket).getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables booking for an event that has already started', async () => {
    fakeApi({
      'GET /api/events': jsonResponse(200, {
        events: [anEvent({ name: 'Already On', startsAt: inHours(-1), seatsAvailable: 50 })],
      }),
    });
    renderApp('/');

    const ticket = await screen.findByRole('article', { name: 'Already On' });
    expect(within(ticket).getByRole('button', { name: /started/i })).toBeDisabled();
  });

  it('shows a friendly empty state', async () => {
    fakeApi({ 'GET /api/events': jsonResponse(200, { events: [] }) });
    renderApp('/');

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('shows load errors with a retry', async () => {
    let calls = 0;
    fakeApi({
      'GET /api/events': () =>
        ++calls === 1
          ? errorResponse(500, 'INTERNAL_ERROR', 'Something went wrong')
          : jsonResponse(200, { events: [anEvent()] }),
    });
    renderApp('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByRole('article', { name: 'Neon Nights Live' })).toBeInTheDocument();
  });
});

describe('searching and filtering', () => {
  beforeEach(() => signIn());

  function setup() {
    return fakeApi({
      'GET /api/events': jsonResponse(200, { events: [anEvent()] }),
      'GET /api/events/search': ({ url }) =>
        jsonResponse(200, {
          events:
            url.searchParams.get('name') === 'nothing'
              ? []
              : [anEvent({ id: 'e9', name: 'Match Found' })],
        }),
    });
  }

  it('searches by name, venue, category, dates and price', async () => {
    const api = setup();
    renderApp('/');
    await screen.findByRole('article', { name: 'Neon Nights Live' });

    await userEvent.type(screen.getByLabelText(/^search/i), 'rock');
    await userEvent.type(screen.getByLabelText(/venue/i), 'Arena');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'CONCERT');
    await userEvent.type(screen.getByLabelText(/^from/i), '2026-07-01');
    await userEvent.type(screen.getByLabelText(/^to/i), '2026-07-31');
    await userEvent.type(screen.getByLabelText(/min price/i), '10');
    await userEvent.type(screen.getByLabelText(/max price/i), '100');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByRole('article', { name: 'Match Found' })).toBeInTheDocument();
    const params = api.callsTo('GET', '/api/events/search').at(-1)!.url.searchParams;
    expect(Object.fromEntries(params)).toEqual({
      name: 'rock',
      venue: 'Arena',
      category: 'CONCERT',
      from: new Date(2026, 6, 1).toISOString(),
      to: new Date(2026, 6, 31, 23, 59, 59, 999).toISOString(),
      minPrice: '10',
      maxPrice: '100',
    });
  });

  it('says when nothing matches and clears back to all upcoming events', async () => {
    const api = setup();
    renderApp('/');
    await screen.findByRole('article', { name: 'Neon Nights Live' });

    await userEvent.type(screen.getByLabelText(/^search/i), 'nothing');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));
    expect(await screen.findByText(/no events match/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /clear/i }));

    expect(await screen.findByRole('article', { name: 'Neon Nights Live' })).toBeInTheDocument();
    expect(screen.getByLabelText(/^search/i)).toHaveValue('');
    expect(api.callsTo('GET', '/api/events')).toHaveLength(2);
  });

  it('catches an impossible price or date range before searching', async () => {
    const api = setup();
    renderApp('/');
    await screen.findByRole('article', { name: 'Neon Nights Live' });

    await userEvent.type(screen.getByLabelText(/min price/i), '50');
    await userEvent.type(screen.getByLabelText(/max price/i), '10');
    await userEvent.type(screen.getByLabelText(/^from/i), '2026-07-10');
    await userEvent.type(screen.getByLabelText(/^to/i), '2026-07-01');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(screen.getByText(/max price can't be below the min price/i)).toBeInTheDocument();
    expect(screen.getByText(/end date can't be before the start date/i)).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo('GET', '/api/events/search')).toHaveLength(0));
  });

  it('tucks the extra filters behind a Filters button that counts active ones', async () => {
    setup();
    renderApp('/');
    await screen.findByRole('article', { name: 'Neon Nights Live' });
    const toggle = screen.getByRole('button', { name: /^filters/i });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(toggle.getAttribute('aria-controls')!);
    expect(panel).toContainElement(screen.getByLabelText(/venue/i));
    expect(panel).not.toContainElement(screen.getByLabelText(/^search/i));

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await userEvent.type(screen.getByLabelText(/venue/i), 'Arena');
    await userEvent.selectOptions(screen.getByLabelText(/category/i), 'SPORTS');
    await userEvent.click(screen.getByRole('button', { name: /^search$/i }));

    expect(
      await screen.findByRole('button', { name: /filters \(2 active\)/i }),
    ).toBeInTheDocument();
  });
});
