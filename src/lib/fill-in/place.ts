/** Where things land on a page. Everything here is in PDF points, measured from the page's top left. */

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
export type Box = Point & Size
/** How far the page is turned on screen, clockwise. */
export type Turn = 0 | 90 | 180 | 270

/** What people type is plain black Helvetica, about the size of the form's own print. */
export const TEXT_SIZE = 10
export const TEXT_LINE = 11.8
/** From the top of a line to the spot that was pressed: the letters then sit on or just above a dotted line. */
export const TEXT_ANCHOR = 6.5
/** Room after the last letter, so the last word never wraps. */
const TEXT_SLACK = 3
const TEXT_MIN_WIDTH = 12

export const TICK_WIDTH = 12
export const CIRCLE_SIZE: Size = { width: 36, height: 18 }
export const SIGNATURE_WIDTH = 110

// Helvetica's own letter widths (thousandths of the text size), space to ~. The
// device's fonts differ, so measuring with them would cut or wrap the text.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584,
  584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667,
  611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500,
  722, 500, 500, 500, 334, 260, 334, 584,
]
/** Letters outside plain Latin get a wide guess: a box that is too wide only leaves room. */
const OTHER_WIDTH = 800

export function lineWidth(line: string, size = TEXT_SIZE) {
  let width = 0
  for (const letter of line) width += WIDTHS[letter.codePointAt(0)! - 32] ?? OTHER_WIDTH
  return (width * size) / 1000
}

/** The box that holds this text without wrapping it. */
export function textSize(text: string): Size {
  const lines = text.split("\n")
  return {
    width: Math.max(TEXT_MIN_WIDTH, ...lines.map((line) => lineWidth(line))) + TEXT_SLACK,
    height: lines.length * TEXT_LINE + 0.4,
  }
}

function turned({ x, y }: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.round(Math.cos(angle)), sin = Math.round(Math.sin(angle))
  return { x: x * cos - y * sin, y: x * sin + y * cos }
}

/** Upright on screen whatever way the page is turned. */
export const uprightRotation = (turn: Turn) => (360 - turn) % 360

/** The spot pressed is the start of the first line. The box is the unturned one: it turns around its middle. */
export function textBox(at: Point, text: string, turn: Turn): Box {
  const size = textSize(text)
  const toMiddle = turned({ x: size.width / 2, y: size.height / 2 - TEXT_ANCHOR }, -turn)
  return { x: at.x + toMiddle.x - size.width / 2, y: at.y + toMiddle.y - size.height / 2, ...size }
}

/** The other way round: the spot that a placed text starts from, wherever it was dragged to. */
export function textStart(box: Box, turn: Turn): Point {
  const fromMiddle = turned({ x: -box.width / 2, y: -box.height / 2 + TEXT_ANCHOR }, -turn)
  return { x: box.x + box.width / 2 + fromMiddle.x, y: box.y + box.height / 2 + fromMiddle.y }
}

/** A box around the spot pressed, lying flat on screen. */
export function boxAround(at: Point, { width, height }: Size, turn: Turn): Box {
  const [w, h] = turn % 180 ? [height, width] : [width, height]
  return { x: at.x - w / 2, y: at.y - h / 2, width: w, height: h }
}

/** What someone typed, ready to go on the page. Nothing typed is null. */
export function cleanText(value: string) {
  const text = value
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[^\S\n]+$/gm, "")
    .replace(/^\n+|\n+$/g, "")
  return text.trim() ? text : null
}
