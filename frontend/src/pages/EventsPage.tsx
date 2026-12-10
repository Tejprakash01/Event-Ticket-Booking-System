import { useAuth } from '../auth/AuthContext';
import { useAsync } from '../lib/useAsync';
import type { EventItem } from '../lib/types';

export function EventsPage() {
  const { api } = useAuth();
  useAsync(() => api.get<{ events: EventItem[] }>('/api/events'), []);
  return <h1 className="font-display text-4xl font-extrabold">Upcoming events</h1>;
}
