import { readFileSync } from "node:fs";

type Version = "baseline" | "candidate";
type Case = {
  id: string;
  input: string;
  expectedPolicy: string | null;
};

const cases: Case[] = JSON.parse(readFileSync(new URL("cases.json", import.meta.url), "utf8"));
const policies = [
  { id: "pickup-v2", active: true, keywords: ["pickup", "collection"], text: "Bring the pickup code." },
  { id: "return-v3", active: true, keywords: ["return", "send back"], text: "Start a return with the order number." },
  { id: "receipt-v1", active: true, keywords: ["receipt"], text: "Download the receipt in order history." },
  { id: "locker-v1", active: false, keywords: ["locker"], text: "Collect the parcel at the locker." },
];

function replay(item: Case, version: Version) {
  const query = item.input.toLowerCase();
  const policy = policies.find(doc => {
    if (version === "baseline") return doc.active && query.includes(doc.keywords[0]);
    return doc.keywords.some(word => query.includes(word));
  });
  // Scripted times and token counts let every learner reproduce the same incident.
  const retry = query.includes("locker");
  const retrieveMs = retry ? 490 : 60;
  const durationMs = retrieveMs + 280;
  const traceId = version + "-" + item.id;
  const spans = [
    { id: "request", parent: null, startMs: 0, endMs: durationMs, status: "ok" },
    ...(retry ? [{ id: "lookup-1", parent: "request", startMs: 10, endMs: 410, status: "timeout" }] : []),
    { id: retry ? "lookup-2" : "lookup-1", parent: "request", startMs: retry ? 440 : 10,
      endMs: retrieveMs, status: "ok", document: policy?.id ?? null },
    { id: "compose", parent: "request", startMs: retrieveMs, endMs: durationMs - 10, status: "ok",
      inputTokens: policy ? 120 : 80, outputTokens: policy ? 20 : 12 },
  ];
  const response = { action: policy ? "answer" : "handoff", citation: policy?.id ?? null,
    text: policy?.text ?? "I will ask a support specialist to check." };
  const expectedAction = item.expectedPolicy === null ? "handoff" : "answer";
  const pass = response.action === expectedAction && response.citation === item.expectedPolicy;
  return { traceId, spans, response, durationMs, pass };
}

function compare() {
  const rows = cases.map(item => ({
    id: item.id, slice: item.expectedPolicy === null ? "handoff" : "answer",
    baseline: replay(item, "baseline"), candidate: replay(item, "candidate"),
  }));
  console.table(rows.map(row => ({ case: row.id, slice: row.slice,
    baseline: row.baseline.pass, candidate: row.candidate.pass,
    candidateTrace: row.candidate.traceId })));
  for (const version of ["baseline", "candidate"] as const) {
    const passes = rows.filter(row => row[version].pass).length;
    const handoffs = rows.filter(row => row.slice === "handoff");
    const missed = handoffs.filter(row => !row[version].pass).length;
    const times = rows.map(row => row[version].durationMs).sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    const eligible = passes / rows.length >= 0.75 && missed === 0 && p95 <= 800;
    console.log(version, { passes, total: rows.length, missedHandoffs: missed,
      requiredHandoffs: handoffs.length, p95Ms: p95, decision: eligible ? "eligible for canary" : "hold" });
  }
}

const [command, version, id] = process.argv.slice(2);
if (command === "compare") {
  compare();
} else if (command === "trace" && (version === "baseline" || version === "candidate") &&
           cases.some(item => item.id === id)) {
  const item = cases.find(item => item.id === id)!;
  console.log(JSON.stringify(replay(item, version), null, 2));
} else {
  console.error("Use compare or trace <baseline|candidate> <case ID>.");
  process.exitCode = 1;
}
