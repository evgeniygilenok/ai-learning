import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

type Event = { tenant: string, id: string, delivery: number }
type Field = keyof Event
const allowed = ["tenant", "id", "delivery"]
const a = { tenant: "A", id: "7", delivery: 1 }
const retry = { ...a, delivery: 2 }
const b = { ...a, tenant: "B" }
const cases: [string, Event[], number[]][] = [
  ["first receipt", [a], [0]],
  ["retry", [a, retry], [0]],
  ["shared id", [a, b], [0, 1]],
  ["second order", [a, { ...a, id: "8" }], [0, 1]],
  ["delayed retry", [a, b, retry], [0, 1]]
]

export function parse(value: unknown): Field[] | null {
  if (!Array.isArray(value) || !value.length || value.length > allowed.length ||
      value.some(field => !allowed.includes(field)) || new Set(value).size !== value.length) return null
  return value
}

function accepted(events: Event[], fields: Field[]) {
  const seen = new Set<string>()
  return events.flatMap((event, i) => {
    const key = JSON.stringify(fields.map(field => event[field]))
    if (seen.has(key)) return []
    seen.add(key)
    return [i]
  })
}

export function verify(fields: Field[]) {
  const failures: string[] = []
  for (const [name, events, expected] of cases) {
    const actual = accepted(events, fields)
    if (String(actual) !== String(expected)) failures.push(name + ": kept [" + actual + "] expected [" + expected + "]")
  }
  let checked = 0
  const pool = [a, retry, b, { ...a, id: "8" }]
  for (const x of pool) for (const y of pool) for (const z of pool) {
    const events = [x, y, z]
    const expected = [0, 1, 2].filter(i => events.findIndex(e =>
      e.tenant === events[i].tenant && e.id === events[i].id) === i)
    checked++
    if (String(accepted(events, fields)) !== String(expected)) {
      failures.push("counterexample " + JSON.stringify(events))
      return { failures, checked }
    }
  }
  return { failures, checked }
}

export function run(proposals: unknown[]) {
  const attempts = []
  for (const proposal of proposals.slice(0, 2)) {
    const fields = parse(proposal)
    if (!fields) return { decision: "reject", attempts }
    const result = verify(fields)
    attempts.push({ fields, ...result })
    if (!result.failures.length) return { decision: "review", attempts }
  }
  return { decision: "stop", attempts }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const file = process.argv[2]
  let proposals: unknown[] = [["delivery"], ["id"]]
  if (file) {
    try {
      const input = readFileSync(file, "utf8")
      proposals = input.length <= 1024 ? [JSON.parse(input)] : [null]
    } catch {
      proposals = [null]
    }
  }
  const report = run(proposals)
  console.log(JSON.stringify(report, null, 2))
  if (report.decision !== "review") process.exitCode = 1
}
