/**
 * A ref that focuses a field as its dialog opens. Use it instead of `autoFocus`
 * there: on phones the dialog is a sheet that is still sliding up from below the
 * screen, and `autoFocus` also scrolls to the field, so the page behind jumps.
 */
export const focusOnOpen = (field: HTMLElement | null) => field?.focus({ preventScroll: true })
