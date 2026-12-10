import { useAuth } from '../auth/AuthContext';
import { useAsync } from '../lib/useAsync';
import type { Booking } from '../lib/types';

export function MyBookingsPage() {
  const { api } = useAuth();
  useAsync(() => api.get<{ bookings: Booking[] }>('/api/bookings/me'), []);
  return <h1 className="font-display text-4xl font-extrabold">My bookings</h1>;
}
