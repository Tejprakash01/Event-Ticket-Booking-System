import { act, render, screen } from '@testing-library/react';
import { Loading } from './ui';

describe('Loading', () => {
  afterEach(() => vi.useRealTimers());

  it('explains a slow first load (the free API host sleeps when idle)', () => {
    vi.useFakeTimers();
    render(<Loading label="Loading events…" />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
    expect(screen.queryByText(/waking up/i)).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5_000));

    expect(screen.getByRole('status')).toHaveTextContent(/waking up/i);
  });
});
