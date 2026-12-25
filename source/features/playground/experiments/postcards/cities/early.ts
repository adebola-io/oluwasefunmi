/** Files on their way before the city's own code has asked for them. */
const coming = new Map<string, Promise<Response>>();

/**
 * Asks for files the moment a card is picked, half a second before the city
 * starts loading. `take` hands them over. Gives back a way to call it off.
 */
export function askEarly(paths: string[]) {
  const abort = new AbortController();
  const { signal } = abort;
  const asked = paths.map((path) => {
    const response = fetch(path, { signal });
    // Whoever takes it hears about it. Until then there is nobody to tell.
    response.catch(() => undefined);
    coming.set(path, response);
    return [path, response] as const;
  });
  return () => {
    abort.abort();
    for (const [path, response] of asked) {
      if (coming.get(path) === response) coming.delete(path);
    }
  };
}

/** Like `fetch`, but gives a file that is already on its way. */
export function take(path: string, options?: RequestInit) {
  const early = coming.get(path);
  coming.delete(path);
  return early?.catch(() => fetch(path, options)) ?? fetch(path, options);
}
