import test from "node:test"
import assert from "node:assert/strict"
import { run } from "./factory.ts"

const valid = ["tenant", "id"]
test("a retry and a shared id expose different defects", () => {
  const result = run([["delivery"], ["id"], valid])
  assert.equal(result.decision, "stop")
  assert.equal(result.attempts.length, 2)
  assert.match(result.attempts[0].failures.join(), /retry/)
  assert.match(result.attempts[1].failures.join(), /shared id/)
})
test("invalid output ends the run", () => {
  for (const value of [null, [], ["id", "id"], ["merge"], { fields: valid }])
    assert.equal(run([value, valid]).decision, "reject")
})
test("only the two equivalent keys reach review", () => {
  for (const fields of [valid, [...valid].reverse()]) {
    const result = run([["id"], fields])
    assert.equal(result.decision, "review")
    assert.equal(result.attempts[1].checked, 64)
  }
  for (const fields of [["tenant"], ["id"], ["delivery"], [...valid, "delivery"], ["tenant", "delivery"], ["id", "delivery"]])
    assert.equal(run([fields]).decision, "stop")
})
