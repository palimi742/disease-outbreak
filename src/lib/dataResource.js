// One immutable snapshot per resource, shared across mounts and Strict Mode effects.
export function createDataResource(loader) {
  let state = { status: "idle", data: null, error: null };
  let pending;
  const listeners = new Set();
  const publish = (next) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  function load() {
    if (state.status === "ready") return Promise.resolve(state.data);
    if (pending) return pending;
    publish({ status: "loading", data: null, error: null });
    pending = Promise.resolve()
      .then(loader)
      .then(
        (data) => {
          publish({ status: "ready", data, error: null });
          return data;
        },
        (error) => {
          publish({ status: "error", data: null, error });
          throw error;
        },
      )
      .finally(() => {
        pending = null;
      });
    return pending;
  }
  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load,
  };
}
