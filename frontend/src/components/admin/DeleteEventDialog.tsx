import { useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { errorMessage } from '../../lib/api';
import type { EventItem } from '../../lib/types';
import { Dialog } from '../Dialog';
import { Alert, Button } from '../ui';

interface DeleteEventDialogProps {
  event: EventItem;
  onClose: () => void;
  onDeleted: (event: EventItem) => void;
}

export function DeleteEventDialog({ event, onClose, onDeleted }: DeleteEventDialogProps) {
  const { api } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.del(`/api/events/${event.id}`);
      onDeleted(event);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <Dialog title={`Delete ${event.name}?`} onClose={onClose}>
      <div className="flex flex-col gap-6">
        {error && <Alert>{error}</Alert>}
        <p className="text-muted">
          The event <span className="font-mono text-ink">{event.code}</span> will be removed for
          good. Events with confirmed bookings can&apos;t be deleted.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row-reverse [&_button]:h-12 sm:[&_button]:h-auto">
          <Button variant="danger" busy={busy} onClick={confirm} className="flex-1">
            Yes, delete event
          </Button>
          <Button variant="secondary" data-autofocus onClick={onClose} className="flex-1">
            Keep event
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
