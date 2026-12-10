import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errorResponse, fakeApi, jsonResponse } from '../test/fakeApi';
import { admin, alice, fakeToken, signIn } from '../test/fixtures';
import { renderApp } from '../test/renderApp';

const noEvents = jsonResponse(200, { events: [] });

async function fillLogin(email: string, password: string) {
  await userEvent.type(screen.getByLabelText(/email/i), email);
  await userEvent.type(screen.getByLabelText(/password/i), password);
  await userEvent.click(screen.getByRole('button', { name: /log in/i }));
}

describe('logging in', () => {
  it('signs in and lands on the events dashboard', async () => {
    const token = fakeToken();
    const api = fakeApi({
      'POST /api/auth/login': jsonResponse(200, { token, user: alice }),
      'GET /api/events': noEvents,
    });
    renderApp('/login');

    await fillLogin('alice@example.com', 'correct horse');

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/auth/login')[0].body).toEqual({
      email: 'alice@example.com',
      password: 'correct horse',
    });
    expect(screen.getByText('Alice Doe')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('session')!).token).toBe(token);
  });

  it('shows the server message for wrong details and stays on the form', async () => {
    fakeApi({
      'POST /api/auth/login': errorResponse(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email or password',
      ),
    });
    renderApp('/login');

    await fillLogin('alice@example.com', 'wrong password');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('button', { name: /log in/i })).toBeEnabled();
    expect(localStorage.getItem('session')).toBeNull();
  });

  it('asks for missing fields without calling the API', async () => {
    const api = fakeApi({});
    renderApp('/login');

    await userEvent.click(screen.getByRole('button', { name: /log in/i }));

    expect(screen.getByText(/enter your email/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toHaveAttribute('aria-invalid', 'true');
    expect(api.calls).toHaveLength(0);
  });

  it('sends signed-out visitors to login and back to where they were going', async () => {
    fakeApi({
      'POST /api/auth/login': jsonResponse(200, { token: fakeToken(), user: alice }),
      'GET /api/bookings/me': jsonResponse(200, { bookings: [] }),
    });
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    await fillLogin('alice@example.com', 'correct horse');

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('skips the login page when already signed in', async () => {
    signIn();
    fakeApi({ 'GET /api/events': noEvents });
    renderApp('/login');

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });
});

describe('registering', () => {
  async function fillRegister(name: string, email: string, password: string) {
    await userEvent.type(screen.getByLabelText(/name/i), name);
    await userEvent.type(screen.getByLabelText(/email/i), email);
    await userEvent.type(screen.getByLabelText(/password/i), password);
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
  }

  it('creates an account and signs straight in', async () => {
    const api = fakeApi({
      'POST /api/auth/register': jsonResponse(201, { token: fakeToken(), user: alice }),
      'GET /api/events': noEvents,
    });
    renderApp('/register');

    await fillRegister('Alice Doe', 'alice@example.com', 'long enough');

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(api.callsTo('POST', '/api/auth/register')[0].body).toEqual({
      name: 'Alice Doe',
      email: 'alice@example.com',
      password: 'long enough',
    });
  });

  it('requires a password of at least 8 characters before submitting', async () => {
    const api = fakeApi({});
    renderApp('/register');

    await fillRegister('Alice', 'alice@example.com', 'short');

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it('shows server field errors next to the matching input', async () => {
    fakeApi({
      'POST /api/auth/register': errorResponse(
        400,
        'VALIDATION_ERROR',
        'Request validation failed',
        [{ field: 'email', message: 'Enter a valid email address' }],
      ),
    });
    renderApp('/register');

    await fillRegister('Alice', 'alice@localhost', 'long enough');

    const email = screen.getByLabelText(/email/i);
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Enter a valid email address');
  });

  it('reports an email that is already registered', async () => {
    fakeApi({
      'POST /api/auth/register': errorResponse(
        409,
        'EMAIL_TAKEN',
        'An account with this email already exists',
      ),
    });
    renderApp('/register');

    await fillRegister('Alice', 'alice@example.com', 'long enough');

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
  });
});

describe('the signed-in session', () => {
  it('logs out and forgets the session', async () => {
    signIn();
    fakeApi({ 'GET /api/events': noEvents });
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: /log out/i }));

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(localStorage.getItem('session')).toBeNull();
  });

  it('returns to login with a notice when the server says the session expired', async () => {
    signIn();
    fakeApi({
      'GET /api/events': errorResponse(401, 'TOKEN_EXPIRED', 'Authentication token has expired'),
    });
    renderApp('/');

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/session has expired/i);
    expect(localStorage.getItem('session')).toBeNull();
  });

  it('shows the Admin link only to admins', async () => {
    fakeApi({ 'GET /api/events': noEvents });
    signIn(alice);
    const { unmount } = renderApp('/');
    await screen.findByRole('heading', { name: /upcoming events/i });
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    unmount();

    signIn(admin);
    renderApp('/');
    await screen.findByRole('heading', { name: /upcoming events/i });
    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
  });

  it('keeps non-admins out of the admin page', async () => {
    signIn(alice);
    fakeApi({ 'GET /api/events': noEvents });
    renderApp('/admin');

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('heading', { name: /manage events/i })).not.toBeInTheDocument();
  });
});
