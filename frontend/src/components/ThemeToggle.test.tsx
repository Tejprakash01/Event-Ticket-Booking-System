import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeSystemTheme } from '../test/matchMedia';
import { ThemeToggle } from './ThemeToggle';

const isDark = () => document.documentElement.classList.contains('dark');

describe('ThemeToggle', () => {
  it('follows the system preference when the user has not chosen', () => {
    fakeSystemTheme('dark');
    render(<ThemeToggle />);

    expect(isDark()).toBe(true);
    expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument();
  });

  it('uses light when the system prefers light', () => {
    fakeSystemTheme('light');
    render(<ThemeToggle />);

    expect(isDark()).toBe(false);
    expect(screen.getByRole('button', { name: /switch to dark theme/i })).toBeInTheDocument();
  });

  it('a saved choice wins over the system preference', () => {
    fakeSystemTheme('dark');
    localStorage.setItem('theme', 'light');
    render(<ThemeToggle />);

    expect(isDark()).toBe(false);
    expect(screen.getByRole('button', { name: /switch to dark theme/i })).toBeInTheDocument();
  });

  it('toggles the theme and remembers the choice', async () => {
    fakeSystemTheme('light');
    render(<ThemeToggle />);

    await userEvent.click(screen.getByRole('button', { name: /switch to dark theme/i }));

    expect(isDark()).toBe(true);
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument();
  });

  it('tracks system changes until the user picks a theme', async () => {
    const system = fakeSystemTheme('light');
    render(<ThemeToggle />);

    act(() => system.set('dark'));
    expect(isDark()).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: /switch to light theme/i }));
    act(() => system.set('dark'));
    expect(isDark()).toBe(false);
  });
});
