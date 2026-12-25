/** Files on their way before the city's own code has asked for them. */
const coming = new Map<string, Promise<Response>>();

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

interface ConnectedNavigator extends Navigator {
  connection?: Connection;
}

/** Whether a visitor would mind having something fetched before they need it. */
export function isShortOfData() {
  const { connection } = navigator as ConnectedNavigator;
  if (!connection) return false;
  return Boolean(connection.saveData) || connection.effectiveType !== "4g";
}

/**
 * Whether to leave out what was not asked for altogether. Browsers call many a
 * working 4G connection "3g", so that alone is no reason.
 */
export function isSavingData() {
  const { connection } = navigator as ConnectedNavigator;
  if (!connection) return false;
  const { saveData, effectiveType = "4g" } = connection;
  return Boolean(saveData) || ["slow-2g", "2g"].includes(effectiveType);
}

/**
 * Brings a file all the way in. Left unread, a large one would stop after its
 * first part and wait for somebody to want the rest.
 */
async function bring(path: string, options: RequestInit) {
  const response = await fetch(path, options);
  if (!response.ok) return response;
  const { status, headers } = response;
  return new Response(await response.blob(), { status, headers });
}

/**
 * Asks for files ahead of time: a city's first ones the moment its card is
 * picked, its night while the visitor looks round by day. They stay packed, as
 * they came, until `take` hands them over.
 */
export function askEarly(paths: string[], priority: RequestPriority = "auto") {
  const abort = new AbortController();
  const { signal } = abort;
  const asked = paths.map((path) => {
    const response = bring(path, { signal, priority });
    // Whoever takes it hears about it. Until then there is nobody to tell.
    response.catch(() => undefined);
    coming.set(path, response);
    return [path, response] as const;
  });
  return {
    /** Whether every one of them made it here. */
    arrived: Promise.all(asked.map(([, response]) => response)).then(
      (responses) => responses.every((response) => response.ok),
      () => false
    ),
    callOff() {
      abort.abort();
      for (const [path, response] of asked) {
        if (coming.get(path) === response) coming.delete(path);
      }
    },
  };
}

/** Like `fetch`, but gives a file that is already on its way. */
export function take(path: string, options?: RequestInit) {
  const early = coming.get(path);
  coming.delete(path);
  return early?.catch(() => fetch(path, options)) ?? fetch(path, options);
}
