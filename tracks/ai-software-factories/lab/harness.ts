import { parse, verify } from "./factory.ts"

type Provider = (task: string, feedback: string | undefined, signal: AbortSignal) => Promise<unknown>
type Trace = { attempt: number, event: string, detail?: string }
const task = "Select tenant, id or delivery fields as a JSON array. Keep the first delivery per order within each shop."

export async function repair(propose: Provider, check = verify, timeoutMs = 1000) {
  const trace: Trace[] = []
  const seen = new Set<string>()
  const controller = new AbortController()
  let feedback: string | undefined
  const deadline = Date.now() + timeoutMs
  let timer: ReturnType<typeof setTimeout>
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(new Error("deadline"))
    }, timeoutMs)
  })
  const finish = (decision: string) => ({ decision, trace })
  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (Date.now() >= deadline) return finish("timeout")
      trace.push({ attempt, event: "request", detail: feedback })
      let raw
      try {
        raw = await Promise.race([propose(task, feedback, controller.signal), expired])
      } catch {
        return finish(controller.signal.aborted ? "timeout" : "provider-error")
      }
      if (Date.now() >= deadline) return finish("timeout")
      const fields = parse(raw)
      if (!fields) return finish("reject")
      const key = JSON.stringify([...fields].sort())
      trace.push({ attempt, event: "candidate", detail: JSON.stringify(fields) })
      if (seen.has(key)) return finish("no-progress")
      seen.add(key)
      let result
      try {
        result = check(fields)
      } catch {
        return finish("verifier-error")
      }
      if (Date.now() >= deadline) return finish("timeout")
      trace.push({ attempt, event: "checked", detail: String(result.checked) })
      if (!result.failures.length) return finish("review")
      feedback = result.failures[0].slice(0, 160)
      trace.push({ attempt, event: "failed", detail: feedback })
    }
    return finish("exhausted")
  } finally {
    clearTimeout(timer!)
  }
}
