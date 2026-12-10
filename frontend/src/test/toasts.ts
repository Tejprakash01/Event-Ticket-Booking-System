import { screen, within } from '@testing-library/react';

/** The app's toast live region. */
export function toasts() {
  return within(screen.getByRole('region', { name: /notifications/i }));
}
