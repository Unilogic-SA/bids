/**
 * Toasts render outside any open modal. A press on one (Undo, View) must not
 * count as a click outside that closes the dialog, drawer or sheet.
 */
export function ignoreToastInteraction(event: { target: EventTarget | null; preventDefault: () => void }) {
  if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) event.preventDefault()
}
