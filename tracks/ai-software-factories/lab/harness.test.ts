import assert from "node:assert/strict"
import test from "node:test"
import { repair } from "./harness.ts"

test("a passing first attempt ends the run", async () => {
  const result = await repair(async () => ["id", "tenant"])
  assert.equal(result.decision, "review")
  assert.equal(result.trace.filter(e => e.event === "request").length, 1)
})
test("one counterexample informs the next call", async () => {
  const result = await repair(async (_, failure) => failure?.startsWith("shared id") ? ["tenant", "id"] : ["id"])
  assert.equal(result.decision, "review")
  assert.equal(result.trace.filter(e => e.event === "request").length, 2)
})
test("reordering an incorrect key is no progress", async () => {
  const result = await repair(async (_, failure) => failure ? ["id", "delivery"] : ["delivery", "id"])
  assert.equal(result.decision, "no-progress")
  assert.equal(result.trace.filter(e => e.event === "checked").length, 1)
})
test("two different failed attempts exhaust the budget", async () => {
  const result = await repair(async (_, failure) => failure ? ["id"] : ["tenant"])
  assert.equal(result.decision, "exhausted")
})
test("separate invalid proposals, provider errors and verifier outages", async () => {
  assert.equal((await repair(async () => ["publish"])).decision, "reject")
  assert.equal((await repair(async () => { throw Error() })).decision, "provider-error")
  const result = await repair(async () => ["id"], () => { throw Error() })
  assert.equal(result.decision, "verifier-error")
  assert.equal(result.trace.length, 2)
})
test("a stalled adapter receives cancellation", async () => {
  let aborted = false
  const result = await repair((_, __, signal) => new Promise(() => {
    signal.addEventListener("abort", () => { aborted = true })
  }), undefined, 25)
  assert.equal(result.decision, "timeout")
  assert.equal(aborted, true)
})
