import { repair } from "./harness.ts"

const scenarios = {
  corrected: () => repair(async (_, failure) => failure?.startsWith("shared id") ? ["tenant", "id"] : ["id"]),
  repeated: () => repair(async () => ["id"]),
  broken: () => repair(async () => ["tenant", "id"], () => { throw new Error("fixture unavailable") }),
  invalid: () => repair(async () => ({ merge: true })),
  slow: () => repair(() => new Promise<never>(() => {}), undefined, 25)
}
for (const [name, run] of Object.entries(scenarios)) {
  const result = await run()
  console.log(name, result.decision)
  console.table(result.trace)
}
