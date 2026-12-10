import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toasts } from '../test/toasts';
import { ToastProvider, useToast } from './Toast';

function Notifier({ message }: { message: string }) {
  const { notify } = useToast();
  return <button onClick={() => notify(message)}>Notify</button>;
}

describe('toasts', () => {
  afterEach(() => vi.useRealTimers());

  it('announces messages in a polite live region that exists up front', async () => {
    render(
      <ToastProvider>
        <Notifier message="Event created" />
      </ToastProvider>,
    );
    const region = screen.getByRole('region', { name: /notifications/i });
    expect(region).toHaveAttribute('aria-live', 'polite');

    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));

    expect(toasts().getByRole('status')).toHaveTextContent('Event created');
  });

  it('can be dismissed', async () => {
    render(
      <ToastProvider>
        <Notifier message="Seats added" />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Notify' }));

    await userEvent.click(toasts().getByRole('button', { name: /dismiss/i }));

    expect(toasts().queryByText('Seats added')).not.toBeInTheDocument();
  });

  it('clears itself after a few seconds', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Notifier message="Booking cancelled" />
      </ToastProvider>,
    );
    act(() => screen.getByRole('button', { name: 'Notify' }).click());
    expect(toasts().getByText('Booking cancelled')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(4_000));
    expect(toasts().getByText('Booking cancelled')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2_000));
    expect(toasts().queryByText('Booking cancelled')).not.toBeInTheDocument();
  });

  it('stacks at most three, dropping the oldest', async () => {
    let n = 0;
    function Many() {
      const { notify } = useToast();
      return <button onClick={() => notify(`Message ${++n}`)}>More</button>;
    }
    render(
      <ToastProvider>
        <Many />
      </ToastProvider>,
    );
    for (let i = 0; i < 4; i++) await userEvent.click(screen.getByRole('button', { name: 'More' }));

    expect(toasts().getAllByRole('status')).toHaveLength(3);
    expect(toasts().queryByText('Message 1')).not.toBeInTheDocument();
    expect(toasts().getByText('Message 4')).toBeInTheDocument();
  });
});
