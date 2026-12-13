// On the Workers Free plan Cloudflare now and then ends a request that uses too
// much CPU, with a 503 (docs/cloudflare-deployment.md). The next try usually works.
const PAUSE_MS = 400

const pause = (signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(signal!.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop)
      resolve()
    }, PAUSE_MS)
    if (signal?.aborted) stop()
    else signal?.addEventListener("abort", stop, { once: true })
  })

/**
 * Runs a read, and once more if it fails, before anyone sees an error. Only for
 * reads: a change that failed may still have been saved.
 */
export async function readAgain<T>(read: () => Promise<T>, signal?: AbortSignal | null): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (signal?.aborted || !navigator.onLine) throw error
    await pause(signal)
    return read()
  }
}

/** `fetch` for GET requests, tried once more after a 503 or a dropped connection. */
export async function fetchAgain(url: string, init?: Omit<RequestInit, "method" | "body">): Promise<Response> {
  let refused: Response | null = null
  return readAgain(async () => {
    const response = await fetch(url, init)
    if (response.status === 503 && !refused) {
      refused = response
      throw new Error("Service unavailable")
    }
    return response
  }, init?.signal).catch((error) => {
    // Offline, so there was no second try: answer with what the server said.
    if (refused && !init?.signal?.aborted && !navigator.onLine) return refused
    throw error
  })
}
