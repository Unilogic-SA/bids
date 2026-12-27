import assert from "node:assert/strict"
import { test } from "node:test"
import { clearPaper, clearSignature, inkBounds, pngBytes, readSignature, storeSignature } from "./signature"

const memory = () => {
  const kept = new Map<string, string>()
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) }
}
const PNG = "data:image/png;base64,iVBORw0="

test("a signature stays with the account that drew it, on this device", () => {
  const storage = memory()
  assert.equal(readSignature(storage, "a"), null)
  assert.equal(storeSignature(storage, "a", PNG), true)
  assert.equal(readSignature(storage, "a"), PNG)
  assert.equal(readSignature(storage, "b"), null)
  clearSignature(storage, "a")
  assert.equal(readSignature(storage, "a"), null)
})

test("only a PNG is kept, and a full or blocked browser is not an error", () => {
  assert.equal(storeSignature(memory(), "a", "javascript:alert(1)"), false)
  assert.equal(storeSignature(null, "a", PNG), false)
  assert.equal(storeSignature({ ...memory(), setItem: () => { throw new Error("full") } }, "a", PNG), false)
  assert.equal(readSignature({ ...memory(), getItem: () => "https://example.test/x.png" }, "a"), null)
  assert.deepEqual([...pngBytes(PNG)].slice(1, 4), [80, 78, 71])
})

test("paper is cleared and the picture is cut to the ink", () => {
  const width = 4, height = 3, data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (const [x, y] of [[1, 1], [2, 1]]) data.set([20, 20, 60, 255], (y * width + x) * 4)
  clearPaper({ data, width, height })
  assert.deepEqual(inkBounds({ data, width, height }), { x: 1, y: 1, width: 2, height: 1 })
  clearPaper({ data: data.fill(255), width, height })
  assert.equal(inkBounds({ data, width, height }), null)
})
