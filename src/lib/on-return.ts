// Coming back to a tab fires "visibilitychange" and "focus" together.
const SAME_RETURN_MS = 500

/**
 * Calls back once each time the person comes back to this tab, or comes back
 * online with it in view. Returns the cleanup, ready to hand to an effect.
 */
export function onReturn(callback: () => void) {
  let last = -Infinity
  const check = () => {
    if (document.visibilityState !== "visible" || !navigator.onLine) return
    const now = performance.now()
    if (now - last < SAME_RETURN_MS) return
    last = now
    callback()
  }
  document.addEventListener("visibilitychange", check)
  window.addEventListener("online", check)
  window.addEventListener("focus", check)
  return () => {
    document.removeEventListener("visibilitychange", check)
    window.removeEventListener("online", check)
    window.removeEventListener("focus", check)
  }
}
