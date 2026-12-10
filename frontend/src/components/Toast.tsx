import type { ReactNode } from 'react';

export function ToastProvider({ children }: { children: ReactNode }) {
  return children;
}

export function useToast() {
  return { notify: (_message: string) => {} };
}
