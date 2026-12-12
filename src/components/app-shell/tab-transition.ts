// A tap on the phone tab bar asks the next page to fade in; any other way of
// moving between pages stays instant. The shell plays it once the new route
// renders, so nothing waits on the animation.

let pending = false

export function requestTabTransition() {
  pending = true
}

/** Fades the page in after a tab bar tap. Opacity only, because a transform
 * would make the page's fixed bars (bulk actions, cookie notice) jump. */
export function playTabTransition(element: HTMLElement | null) {
  if (!pending) return
  pending = false
  if (!element || typeof element.animate !== "function") return
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  element.animate([{ opacity: 0.35 }, { opacity: 1 }], {
    duration: 240,
    easing: "cubic-bezier(0.32, 0.72, 0, 1)",
  })
}
