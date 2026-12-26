import assert from "node:assert/strict"
import { test } from "node:test"
import { boxAround, cleanText, lineWidth, textBox, textSize, textStart, uprightRotation, type Turn } from "./place"

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.001, `${a} is not ${b}`)

test("a text's box fits what was typed", () => {
  near(lineWidth("Hello"), 22.78)
  const one = textSize("Your Business (Pty) Ltd"), two = textSize("Your Business (Pty) Ltd\nDurban")
  assert.ok(one.width > lineWidth("Your Business (Pty) Ltd"))
  assert.equal(one.width, two.width)
  assert.ok(two.height > one.height * 1.9)
  assert.ok(textSize("").width > 10)
  assert.ok(lineWidth("ŝ") >= lineWidth("m") * 0.9)
})

test("text starts at the spot pressed, on upright and turned pages", () => {
  const at = { x: 200, y: 300 }
  const flat = textBox(at, "MAAA0123456", 0)
  near(flat.x, 200)
  near(flat.y, 293.5)
  for (const turn of [0, 90, 180, 270] as Turn[]) {
    const start = textStart(textBox(at, "MAAA0123456", turn), turn)
    near(start.x, at.x)
    near(start.y, at.y)
  }
  // On a page turned a quarter clockwise, reading right is going up the page's own side.
  const box = textBox(at, "MAAA0123456", 90)
  assert.ok(box.y + box.height / 2 < at.y)
  assert.equal(uprightRotation(90), 270)
  assert.equal(uprightRotation(0), 0)
})

test("a circle lies flat around the spot pressed", () => {
  assert.deepEqual(boxAround({ x: 100, y: 50 }, { width: 36, height: 18 }, 0), { x: 82, y: 41, width: 36, height: 18 })
  assert.deepEqual(boxAround({ x: 100, y: 50 }, { width: 36, height: 18 }, 270), { x: 91, y: 32, width: 18, height: 36 })
})

test("empty text is nothing, and stray spaces go", () => {
  assert.equal(cleanText(" \n "), null)
  assert.equal(cleanText("\nOne  \r\n Two\t3\n"), "One\n Two 3")
})
