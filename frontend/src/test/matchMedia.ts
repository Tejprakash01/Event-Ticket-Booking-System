type Listener = (event: MediaQueryListEvent) => void;

/**
 * jsdom has no matchMedia. This fake reports a chosen OS colour scheme and
 * lets a test flip it to simulate the user changing their system setting.
 */
export function fakeSystemTheme(initial: 'light' | 'dark') {
  let dark = initial === 'dark';
  const listeners = new Set<Listener>();

  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return query.includes('dark') ? dark : !dark;
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, listener: Listener) => listeners.add(listener),
      removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;

  return {
    set(next: 'light' | 'dark') {
      dark = next === 'dark';
      listeners.forEach((listener) => listener({ matches: dark } as MediaQueryListEvent));
    },
  };
}
