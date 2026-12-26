/** Destroy the old preview before changing selection, including on a denied refresh. */
export function restrictedRequest<T>(display: (value: T | null) => void) {
  let active: AbortController | undefined;
  const clear = () => {
    active?.abort();
    active = undefined;
    display(null);
  };
  return {
    clear,
    async load(read: (signal: AbortSignal) => Promise<T | null>) {
      clear();
      const controller = new AbortController();
      active = controller;
      try {
        const value = await read(controller.signal);
        if (!controller.signal.aborted) display(value);
      } catch (error) {
        if (!controller.signal.aborted) throw error;
      }
    },
  };
}
