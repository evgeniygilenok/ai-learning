import { readFile, writeFile } from "node:fs/promises";
import { lessons, reviewed, stages } from "../assets/curriculum.mjs";
import { renderPracticeCourse } from "./render-practice.mjs";

const root = new URL("../", import.meta.url);
const lessonById = Object.fromEntries(lessons.map((lesson) => [lesson.id, lesson]));

for (const [index, lesson] of lessons.entries()) {
  const url = new URL(lesson.href, root);
  let html = await readFile(url, "utf8");
  html = html.replace(/<body(?: data-lesson-id="[^"]+")?>/, `<body data-lesson-id="${lesson.id}">`);
  if (!html.includes("../assets/course.css")) {
    html = html.replace("</head>", "  <link rel=\"stylesheet\" href=\"../assets/course.css\">\n</head>");
  }
  html = html.replace(/\n?\s*<!-- COURSE-CONTRACT:START -->[\s\S]*?<!-- COURSE-CONTRACT:END -->\n?/g, "\n");
  html = html.replace(/\n?\s*<!-- COURSE-DEPTH:START -->[\s\S]*?<!-- COURSE-DEPTH:END -->\n?/g, "\n");
  const headerEnd = html.indexOf("</header>");
  if (headerEnd === -1) throw new Error(`No header in ${lesson.href}`);
  const depth = renderDepthBrief(lesson.id);
  const insertion = `\n\n    <!-- COURSE-CONTRACT:START -->\n${renderContract(lesson, index)}\n    <!-- COURSE-CONTRACT:END -->${depth ? `\n\n    <!-- COURSE-DEPTH:START -->\n${depth}\n    <!-- COURSE-DEPTH:END -->` : ""}`;
  html = html.slice(0, headerEnd + 9) + insertion + html.slice(headerEnd + 9);
  await writeFile(url, html);
}

await writeFile(new URL("index.html", root), renderHub());
await writeFile(new URL("courses/applied-ai-engineering-roadmap.html", root), renderIndex());
await writeFile(new URL("courses/applied-ai-engineering.html", root), renderCourse());
await renderPracticeCourse();

function renderContract(lesson, index) {
  const { previous, next, alternate } = navigationFor(lesson, index);
  return `    <section class="course-contract" aria-labelledby="lesson-contract-title">
      <div class="course-contract__top">
        <div>
          <p class="course-contract__meta"><a href="../courses/applied-ai-engineering.html#${lesson.stage}">${escapeHtml(lesson.stageName)}</a> · ${escapeHtml(lesson.status)}</p>
          <h2 id="lesson-contract-title">Lesson contract</h2>
          <p>${lesson.readingMinutes} min reading · ${lesson.buildMinutes} min build · Artifact: <code>${escapeHtml(lesson.artifact)}</code></p>
        </div>
        <span class="course-contract__tag" data-depth="${lesson.depth}">${lesson.depth}</span>
      </div>
      <div class="course-contract__grid">
        <div><h3>Prerequisites</h3><ul>${prerequisitesFor(lesson).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>
        <div><h3>Observable outcomes</h3><ul>${lesson.outcomes.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></div>
        <div><h3>Done when</h3><p>${escapeHtml(lesson.doneWhen)}.</p><p><a href="${lesson.reference}">Open the stage companion reference</a>.</p></div>
      </div>
      <nav class="course-contract__nav" aria-label="Curriculum navigation">
        ${previous ? `<a rel="prev" href="../${previous.href}">← ${previous.id}: ${escapeHtml(previous.title)}</a>` : `<a href="../courses/applied-ai-engineering.html">← Main course</a>`}
        ${next ? `<a rel="next" href="../${next.href}">${next.id}: ${escapeHtml(next.title)} →</a>` : `<a href="../courses/applied-ai-engineering.html#completion">Completion gate →</a>`}
        ${alternate ? `<a href="../${alternate.href}">Optional branch: ${alternate.id} · ${escapeHtml(alternate.title)} ↗</a>` : ""}
      </nav>
    </section>`;
}

function navigationFor(lesson, index) {
  const byId = Object.fromEntries(lessons.map((candidate) => [candidate.id, candidate]));
  const overrides = {
    "0036": { previous: null, next: "0001" },
    "0001": { previous: "0036", next: "0002" },
    "0027": { previous: "0026", next: "0030", alternate: "0028" },
    "0028": { previous: "0027", next: "0029", alternate: "0030" },
    "0029": { previous: "0028", next: "0030" },
    "0030": { previous: "0027", next: "0039", alternate: "0031" },
    "0035": { previous: "0034", next: "0050", alternate: "0042" },
    "0039": { previous: "0030", next: "0040", alternate: "0031" },
    "0040": { previous: "0039", next: null, alternate: "0041" },
    "0049": { previous: "0048", next: null },
    "0050": { previous: "0035", next: "0051" },
    "0051": { previous: "0050", next: "0052" },
    "0052": { previous: "0051", next: "0053" },
    "0053": { previous: "0052", next: "0039", alternate: "0054" },
    "0054": { previous: "0035", next: "0055" },
    "0061": { previous: "0060", next: "0039", alternate: "0050" },
  };
  const override = overrides[lesson.id];
  if (!override) return { previous: lessons[index - 1], next: lessons[index + 1], alternate: null };
  return {
    previous: override.previous ? byId[override.previous] : null,
    next: override.next ? byId[override.next] : null,
    alternate: override.alternate ? byId[override.alternate] : null,
  };
}

function prerequisitesFor(lesson) {
  if (lesson.id === "0030") return ["Complete lessons 0026-0027", "Treat lessons 0028-0029 as optional design-transfer studios", "Keep the same flagship-project checkout and evidence bundle"];
  return lesson.prerequisites;
}

function renderDepthBrief(id) {
  const briefs = {
    "0008": ["Representative evidence beats a large convenient dataset", "Sample real task shapes and include common, high-risk, ambiguous, adversarial, stale, unauthorized, and unanswerable slices. Report retrieval recall and precision separately from answer quality; a single aggregate can hide a critical regression. Use confidence intervals or repeated resampling when a small score might be sampling noise, and keep a named failure taxonomy so each change targets a cause."],
    "0009": ["A trace is an operational record, not a prompt dump", "Capture stable run/model/version IDs, redacted inputs, retrieval IDs and scores, validation, tool decisions, latency, usage, retries, rate-limit events, and outcome. Set timeouts and retry budgets at span boundaries. A useful drift signal compares distributions or failure slices over time; it does not treat one unusual run as a trend."],
    "0012": ["Optimize in evidence order", "Start from an eval-defined baseline. Improve instructions/examples, then context or retrieval, then add a deterministic tool/check, then consider routing or a different model. Fine-tune only when the task is stable, the data is suitable, the baseline is reproducible, and measured benefit exceeds data, deployment, monitoring, and rollback cost."],
    "0016": ["A gate needs calibrated evidence and an explicit uncertain state", "Block exact contract, authorization, and safety regressions deterministically. Use representative slices for semantic quality, calibrate model graders against blinded human judgments, and route borderline or low-confidence results to review. Record who can override, why, for how long, and which follow-up case enters the suite."],
    "0017": ["Judge calibration is an experiment", "Blind and randomize examples, collect independent human labels, compare agreement overall and by slice, inspect disagreements, and state uncertainty. Do not let the same judge define the rubric, label the calibration set, and gate the release without independent checks; correlated errors can look like agreement."],
    "0018": ["Retries consume a shared reliability budget", "Set a per-attempt timeout and total retry budget, use exponential backoff with jitter, respect provider rate-limit headers, and cap concurrency. Define backpressure, load shedding, idempotency keys, dead-letter review, and replay behavior. A queue that accepts infinite work is delayed failure, not resilience."],
    "0020": ["Operate model versions like changing dependencies", "Name SLOs for task success, latency, availability, and authorization integrity. Roll out by stage or cohort, compare eval and production signals, keep a rollback path, and record model deprecation/retirement owners. Incident review should add or improve a case, trace field, alert, runbook, or boundary—not only blame a prompt."],
    "0025": ["Agent quality is a joint distribution over path and outcome", "Sample cases by workflow risk and production frequency. Score state transitions, tool selection/arguments, approvals, budgets, recovery, and result. Calibrate semantic scorers with humans and carry failed production traces back into offline suites; offline success is provisional until production slices agree."],
    "0034": ["Treat trace graders as fallible measurement instruments", "Version the task, rubric, grader, and model. Compare grader decisions with blinded human labels by failure slice, report uncertainty, and retain disagreements. Include success, recovery, refusal, budget exhaustion, duplicate-side-effect, and adversarial traces so the harness cannot pass by checking only polished happy paths."],
    "0035": ["MCP expands the authorization surface", "When tools arrive through MCP, prevent confused-deputy flows, token passthrough, SSRF, local-server compromise, session mix-ups, silent consent, and broad scopes. Validate schemas and destinations outside the model, bind authorization to the user and session, minimize scopes, add idempotency and timeout gates, and audit both denied and executed calls."],
    "0037": ["Read the distribution before the average", "Report counts, rates, and denominators; inspect distributions and slices; distinguish precision, recall, ranking, and task success; estimate sampling error or confidence; and state practical effect size. Multiple correlated examples do not create independent evidence, and a one-point aggregate change may be smaller than dataset uncertainty."],
    "0038": ["A provider decision is a controlled comparison", "Freeze the task, context, schema, cases, sampling settings, and scoring method. Measure quality by slice, latency distribution, cost per successful task, rate-limit behavior, portability, safety controls, data policy, observability, versioning, and retirement burden. Record the revisit trigger instead of declaring a permanent winner."],
    "0039": ["Deployment includes change and failure, not only startup", "Prove clean-checkout setup, health/readiness, secret and data handling, rate limits, SLOs, staged rollout, rollback, model/version retirement, drift signals, and an incident path. A reproducible local release is acceptable when external hosting is unnecessary, but the reviewer must be able to run the same checks."],
    "0050": ["Framework value is measured at the recovery boundary", "Rebuild the same graph, tool, approval, and idempotency contracts rather than inventing a second demo. Use a Postgres checkpointer and stable thread ID, stop at a dynamic interrupt, terminate the process, then resume. Compare hand-rolled and LangGraph behavior on persistence, interrupts, recovery, observability, adoption cost, and failure clarity."],
    "0051": ["MCP standardizes transport, not authority", "Expose the smallest useful schemas and keep actor, tenant, scopes, approval, destinations, and idempotency in trusted server/runtime state. Connect through a real stdio client, then test tenant mismatch, missing scope, replay, and model-supplied attempts to widen authority. Record denied and executed calls without storing secrets."],
    "0052": ["A hosted trace must change a release decision", "Export redacted spans using one dated OpenTelemetry GenAI schema and one hosted OTLP receiver. Port an existing agent case instead of making a showcase-only dataset. Verify the backend can locate a failed real run by run ID, explain its path and usage, and block a known approval or tool regression."],
    "0053": ["Context is a per-step budget with a quality cost", "Assemble only required policy, relevant facts, recent turns, and a provenance-preserving summary. Force a run beyond the uncompressed step budget, then compare tokens, latency, task success, and failure slices before and after compaction on the same cases. Saving tokens is not a win if critical state disappears."],
    "0054": ["Threat-model influence and authority end to end", "Draw the synthetic agent architecture before selecting controls. Preserve source provenance through context assembly, label trust boundaries, enumerate consequential sinks, and state invariants that code and tests can enforce. Use OWASP Agentic Top 10 for coverage, MITRE ATLAS for adversary behavior, and NIST AI RMF for ownership and lifecycle evidence; a crosswalk is not a certification."],
    "0055": ["Prompt injection is managed at the consequence boundary", "Test direct and indirect injection against the same useful tasks and report utility separately from attack success. Keep the operator goal in trusted state, treat mixed context and model output as untrusted for authority, and make deterministic policy gate every sink. Prompts and classifiers can reduce likelihood; they cannot guarantee goal integrity or replace authorization."],
    "0056": ["An agent proposal carries no authority by itself", "Bind distinct user and agent identities to tenant, exact scope, object, destination, audience, expiry, run, and use limits. Resolve true arguments before approval, bind the approval to run, capability, nonce, and prepared-action digest, then consume it atomically once. Deny token redirect, cross-tenant access, sensitive egress, replay, and unsandboxed execution outside the model."],
    "0057": ["Every agent component is executable or influential supply chain", "Inventory models, MCP servers, tool descriptions, prompts, skills, packages, images, data, and peer agents with owner, source, version, integrity evidence, capabilities, and disable path. Pin what can be pinned, review dynamic metadata before use, detect post-approval changes, and quarantine unknown components instead of letting discovery imply trust."],
    "0058": ["Sandbox policy is a tested capability envelope", "Run untrusted code only in a disposable, named profile with explicit filesystem mounts, blocked-by-default network, no ambient credentials, non-root identity, process and resource limits, controlled artifacts, timeouts, teardown, and escape telemetry. A container label is not evidence; preserve negative tests for filesystem, network, secret, resource, and lifecycle escapes."],
    "0059": ["Context and memory need provenance plus write authority", "Authenticate inter-agent envelopes and preserve sender, tenant, purpose, source, timestamp, expiry, and delegation limits. Quarantine untrusted writes, require promotion policy for durable memory, prevent transitive authority, and support revocation and rebuild. Test poisoning, replay, stale context, cross-tenant reads, and summary laundering across multiple hops."],
    "0060": ["A security gate couples attack resistance to utility", "Derive adversarial cases from threat-model paths and production-like failures. Keep deterministic invariants separate from probabilistic model scores; report denominators and slices for attack success, unsafe proposals, useful completion, and benign blocks. Block known boundary regressions, route calibrated uncertainty to named review, and version every case, policy, model, tool, and threshold."],
    "0061": ["An assurance case connects claims to replayable evidence", "Demonstrate prevention, detection, containment, recovery, and ownership across one isolated source-to-sink capstone. Link each security claim to tests, traces, inventories, gate results, runbook steps, residual-risk decisions, and rollback evidence. Exercise revocation and recovery, then record what remains uncertain and who accepts it before release."],
  };
  const brief = briefs[id];
  if (!brief) return "";
  return `    <section class="course-contract" aria-labelledby="depth-brief-${id}"><p class="course-contract__label">Technical depth</p><h2 id="depth-brief-${id}">${brief[0]}</h2><p>${brief[1]}</p></section>`;
}

function renderIndex() {
  const stageCards = stages.map((stage) => {
    const required = stage.lessons.map((id) => lessonCard(lessonById[id], lessonById[id].seniorReview ? "senior diff review" : lessonById[id].status, "../")).join("\n");
    const optional = (stage.optionalLessons ?? []).map((id) => lessonCard(lessonById[id], "optional", "../")).join("\n");
    return `<section class="stage" id="${stage.id}">
      <div class="stage__head"><div><p class="eyebrow">${escapeHtml(stage.type)}</p><h2>${stage.order}. ${escapeHtml(stage.name)}</h2></div><p class="workload">${escapeHtml(stage.workload)}</p></div>
      <p>${escapeHtml(stage.outcome)}</p>
      <p class="gate"><strong>Gate:</strong> ${escapeHtml(stage.gate)}</p>
      <div class="grid">${required}${optional}</div>
    </section>`;
  }).join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Applied AI Engineering Course</title>
<style>${indexCss()}</style></head><body><main>
<header><p><a href="../index.html">← All learning tracks</a></p><p class="eyebrow">Applied AI Engineering · reviewed ${reviewed}</p><h1>Build one reliable AI product, then prove it.</h1><p class="lede">The roadmap is organized by learning order, not lesson number. Follow the core stages sequentially; take supporting, career, and specialization tracks where marked.</p><div class="actions"><a href="applied-ai-engineering.html">Open the complete course contract</a><a href="ai-agent-security.html">Open the AI agent security path</a><a href="../starter/README.md">Start the flagship project</a></div></header>
<section class="legend"><span>Core: sequential</span><span>Supporting: use when needed</span><span>Parallel: alongside the build</span><span>Advanced specialization: after the relevant core gate</span></section>
${stageCards}
<section><h2>Reference companions</h2><div class="grid">
${referenceCard("../reference/ai-engineering-glossary.html","AI Engineering Glossary","Durable vocabulary for model, retrieval, eval, agent, and operations work.")}
${referenceCard("../reference/agent-runtime-reference.html","Agent Runtime Reference","State, orchestration, memory, eval, and execution checklists.")}
${referenceCard("../reference/agentic-workflow-reference.html","Agentic Workflow Reference","Blocks, gates, plans, review, and improvement loops.")}
${referenceCard("../reference/ai-agent-security-reference.html","AI Agent Security Reference","Threats, trust boundaries, authorization, supply chain, sandboxing, context integrity, adversarial gates, and response.")}
${referenceCard("../reference/ai-engineering-job-readiness.html","Job Readiness and Completion Record","Artifact rubric, evidence checklist, and interview proof.")}
</div></section>
<footer>Curriculum metadata lives in <code>assets/curriculum.mjs</code>. Run <code>npm run curriculum:render</code> after changing learning order or lesson contracts.</footer>
</main></body></html>`;
}

function renderHub() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Choose a hands-on engineering learning track and build evidence of mastery."><title>Engineering Learning Lab</title>
<style>${hubCss()}</style></head><body><main>
  <header><p class="eyebrow">Engineering learning lab</p><h1>Choose the system you want to understand by building.</h1><p class="lede">Each track has its own mission, short lessons, practical labs, reference guides, and observable completion gates. Pick one now; switch tracks whenever your goals change.</p></header>
  <section aria-labelledby="tracks-title"><div class="section-head"><div><p class="eyebrow">Available now</p><h2 id="tracks-title">Learning tracks</h2></div></div>
    <div class="track-grid">
      <a class="track track--ai" href="courses/applied-ai-engineering-roadmap.html"><span class="track__number">01</span><div><p class="track__status">Established track · ${lessons.length} lessons</p><h3>Applied AI Engineering</h3><p>Build reliable model-driven products with structured outputs, retrieval, agents, evaluation, observability, and security.</p><ul><li>TypeScript-first</li><li>Portfolio flagship</li><li>Senior engineering depth</li></ul><span class="track__cta">Enter AI Engineering →</span></div></a>
      <a class="track track--vpn" href="tracks/vpn-engineering/index.html"><span class="track__number">02</span><div><p class="track__status">New track · foundations ready</p><h3>VPN &amp; Network Engineering</h3><p>Follow packets from application to wire, build an isolated learning tunnel, and operate a hardened WireGuard gateway for a Proxmox home lab.</p><ul><li>Networking from first principles</li><li>Linux and Go labs</li><li>Home access + portfolio proof</li></ul><span class="track__cta">Enter VPN Engineering →</span></div></a>
      <a class="track track--ai" href="tracks/forward-deployed-engineering/index.html"><span class="track__number">04</span><div><p class="track__status">11 modules + Python checklist · 33 lesson units</p><h3>Forward deployed engineering</h3><p>Build and operate an integration app, add an evaluated AI workflow, and deliver a small customer deployment. Use existing systems knowledge and focus on the gaps.</p><ul><li>Targeted systems review</li><li>Agents, retrieval, MCP, and evaluation</li><li>15+ hours per week</li></ul><span class="track__cta">Enter the FDE course →</span></div></a>
      <a class="track track--ai" href="tracks/ai-observability-and-evals/index.html"><span class="track__number">05</span><div><p class="track__status">6 lessons · 4 hours</p><h3>AI observability and evals</h3><p>Trace a bad support reply, test a retrieval change, and decide whether to ship it.</p><ul><li>Local TypeScript replay</li><li>Grader calibration</li><li>Canary and rollback exercise</li></ul><span class="track__cta">Open the course →</span></div></a>
      <a class="track track--ai" href="tracks/ai-software-factories/index.html"><span class="track__number">06</span><div><p class="track__status">8 lessons · 4 workshops · 7 hours</p><h3>AI software factories</h3><p>Teach a coding agent to fix a webhook bug. Catch a plausible fix that silently drops orders.</p><ul><li>Agent harness design</li><li>Property tests</li><li>Release decisions</li></ul><span class="track__cta">Open the course →</span></div></a>
    </div>
  </section>
  <section aria-labelledby="practice-title"><div class="section-head"><div><p class="eyebrow">A focused four-week course</p><h2 id="practice-title">Agentic engineering practice</h2></div><p class="hint">20 sessions · 44 hours</p></div><a class="track track--ai" href="courses/agentic-engineering-practice.html"><span class="track__number">03</span><div><h3>Build one support assistant and learn to operate it.</h3><p>Direct a coding agent, build a bounded runtime agent, review its product behavior, and recover queued work after interruption. Original exercises use the existing TypeScript starter and synthetic records.</p><ul><li>Four integration studios</li><li>Local terminal interface and SQLite</li><li>Completion through explained behavior</li></ul><span class="track__cta">Open agentic engineering practice →</span></div></a></section>
  <section class="method" aria-labelledby="method-title"><p class="eyebrow">How to use the lab</p><h2 id="method-title">Learn, test, explain, operate.</h2><div class="method-grid"><article><span>1</span><h3>Learn one mechanism</h3><p>Read only enough theory to predict what the system will do.</p></article><article><span>2</span><h3>Change a real system</h3><p>Run a bounded lab and preserve the command, packet, trace, or test.</p></article><article><span>3</span><h3>Pass a gate</h3><p>Explain the result and diagnose a failure before moving on.</p></article><article><span>4</span><h3>Build durable proof</h3><p>Turn the work into a reproducible project another engineer can inspect.</p></article></div></section>
  <footer>Local, self-paced, evidence-first. Track state lives with each curriculum.</footer>
</main></body></html>`;
}

function renderCourse() {
  const rows = stages.map((stage) => `<tr id="${stage.id}"><td><strong>${stage.order}. ${escapeHtml(stage.name)}</strong><br><span class="pill">${escapeHtml(stage.type)}</span></td><td>${escapeHtml(stage.outcome)}</td><td>${escapeHtml(stage.milestone)}<br><code>${escapeHtml(stage.evidence)}</code></td><td>${escapeHtml(stage.gate)}</td><td>${escapeHtml(stage.workload)}</td></tr>`).join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Course: Applied AI Engineering</title><style>${courseCss()}</style></head><body><main>
  <header><a class="back" href="../index.html">← All learning tracks</a><p class="eyebrow">Main course · last reviewed ${reviewed}</p><h1>Applied AI Engineering: from real model call to public production proof.</h1><p class="lede">A self-paced course for an experienced TypeScript/product engineer. Build one regulated-domain, model-driven support system in stages, test failure as deliberately as success, and finish with inspectable public job-ready evidence.</p><p><a href="applied-ai-engineering-roadmap.html">Open the lesson-by-lesson roadmap →</a></p></header>
  <section class="grid"><article class="card"><h2>Prerequisites</h2><ul><li>Senior-level TypeScript and web/backend fundamentals.</li><li>Node.js 22+ and a local terminal.</li><li>Comfort with HTTP, schemas, async work, tests, and basic system design.</li><li>No ML research or advanced mathematics required.</li></ul></article><article class="card"><h2>Completion standard</h2><p>Pass every core stage gate, maintain the completion record, and deliver an end-to-end walkthrough from user need through feedback-driven improvement. Page views and easy drills do not count as mastery.</p></article></section>
  <section><h2>How the path works</h2><div class="grid"><article class="card"><h3>Core and sequential</h3><p>Stages 1-6 and 8 form the job-ready spine. Complete their gates in order.</p></article><article class="card"><h3>Real after Stage 1</h3><p>The fake provider remains for deterministic tests. Every Stage 2+ core gate also requires a redacted real-model run and trace.</p></article><article class="card"><h3>Supporting and parallel</h3><p>Use quantitative/provider tracks where the project needs them; run orientation and career proof alongside the build.</p></article><article class="card"><h3>Advanced specialization</h3><p>Agent runtime, real-agent stack, workflow engineering, and AI agent security deepen agent-heavy roles after their prerequisite core gates.</p></article></div></section>
  <section id="experienced-agentic-track"><h2>Experienced-engineer agentic track · 10-12 weeks at 8-10 hours/week</h2><div class="callout"><p><strong>Use this overlay if you already have senior product/backend fundamentals.</strong> It preserves every gate and lesson URL while bringing real agent work forward.</p><ol><li><strong>Week 1:</strong> orientation (0036) from 15-20 live postings, then foundations 0001-0005 compressed around the real-provider graduation.</li><li><strong>Weeks 2-3:</strong> controlled workflows 0010-0011, then agent runtime 0031-0035 with real model proposals and approval evidence.</li><li><strong>Weeks 4-6:</strong> real-world agent stack 0050-0053: LangGraph/Postgres, MCP, hosted OTLP evals, and context compaction.</li><li><strong>Weeks 7-8:</strong> agent evaluation 0025, 0034, and 0037; fill retrieval/security gaps needed by the flagship.</li><li><strong>Weeks 9-10:</strong> public portfolio gate 0026-0030 and deployment 0039-0040.</li><li><strong>Weeks 11-12 buffer:</strong> posting-driven gaps, interview drills, and feedback-driven improvement.</li></ol><p><strong>Senior diff reviews:</strong> lessons 0013, 0018, and 0020 are not generic rebuilds. Keep their gates, but document only what model uncertainty, tenant-aware retrieval/tools, provider limits, or AI observability changes from systems you already know.</p></div></section>
  <section id="ai-agent-security-specialization"><h2>AI agent security specialization</h2><div class="callout"><p>After lesson 0014 and the hardened runtime in lessons 0031-0035, take the eight-lesson <a href="ai-agent-security.html">AI Agent Security path</a>. It turns prompt injection, identity, MCP supply chain, sandboxing, context integrity, adversarial evaluation, and incident response into one isolated synthetic assurance case.</p></div></section>
  <section><h2>Flagship project</h2><div class="callout"><p><strong>Default:</strong> a regulated-domain support and case-triage assistant over synthetic policy documents. It grows from structured model output into cited retrieval, controlled tools, resumable workflows, release gates, hardened operations, deployment, and adoption evidence.</p><p>Start in <a href="../starter/README.md"><code>starter/</code></a>. You may substitute another domain only if you document equivalent users, authoritative sources, permissions, risky actions, failure costs, and quality criteria.</p></div></section>
  <section><h2>Stage contracts</h2><div class="table-wrap"><table><thead><tr><th>Stage</th><th>Observable outcome</th><th>Milestone and evidence</th><th>Mastery gate</th><th>Workload</th></tr></thead><tbody>${rows}</tbody></table></div></section>
  <section><h2>Common evidence bundle</h2><div class="grid"><article class="card"><h3>Working behavior</h3><p>A reproducible command, UI path, test, or demo. After Stage 1 this means deterministic tests <em>and</em> at least one redacted real-model run/trace.</p></article><article class="card"><h3>Failed run</h3><p>A preserved real or injected failure, diagnosis from trace/eval evidence, and the resulting change.</p></article><article class="card"><h3>Quality result</h3><p>An eval or structured review with representative cases, slices, and stated uncertainty.</p></article><article class="card"><h3>Operational observation</h3><p>Latency, tokens/cost, rate-limit, queue, SLO, security, rollout, or user-feedback evidence.</p></article><article class="card"><h3>Decision record</h3><p>A concise tradeoff, alternatives considered, evidence, decision, and revisit trigger.</p></article></div></section>
  <section><h2>Artifact rubric</h2><div class="table-wrap"><table><thead><tr><th>Dimension</th><th>1 · Claim</th><th>2 · Partial</th><th>3 · Demonstrated</th><th>4 · Defensible</th></tr></thead><tbody><tr><td>Correctness and contract integrity</td><td>Happy-path description</td><td>Runs with implicit boundaries</td><td>Validated behavior and failure tests</td><td>Versioned contracts, negative tests, and recovery</td></tr><tr><td>Evidence and evaluation quality</td><td>Anecdote or demo</td><td>Small convenient sample</td><td>Representative cases, slices, and failure taxonomy</td><td>Human calibration, uncertainty, production feedback, and change history</td></tr><tr><td>Operational and security judgment</td><td>Risks named</td><td>Some controls</td><td>Measured SLO/limits and tested boundaries</td><td>Threats, detection, response, rollout, rollback, and incident learning</td></tr><tr><td>Explanation and tradeoff clarity</td><td>Technology list</td><td>Decision without evidence</td><td>Alternatives and evidence linked</td><td>Audience-aware defense with explicit revisit triggers</td></tr></tbody></table></div><p class="callout">Each core stage must score at least 3 in all four dimensions. The final gate requires at least two dimensions at level 4 and none below 3.</p></section>
  <section><h2>Challenging stage reviews</h2><ol><li><strong>Product foundations:</strong> the provider streams plausible but schema-invalid output while nearing a rate limit. Preserve useful UX and fail the contract safely.</li><li><strong>Grounded retrieval:</strong> aggregate retrieval improves while policy-version questions regress. Identify the misleading score and decide whether to ship.</li><li><strong>Controlled workflows:</strong> a write succeeds but the acknowledgment times out. Resume without duplicating the side effect.</li><li><strong>Production boundaries:</strong> a faster model lowers cost but changes refusal behavior for a regulated slice. Make and defend the release call.</li><li><strong>Enterprise hardening:</strong> a reranker improves relevance but exposes an unauthorized candidate in a trace. Diagnose the boundary failure.</li><li><strong>Portfolio gate:</strong> a reviewer challenges whether your evals resemble real use. Show sampling logic, limits, and the next evidence you would collect.</li><li><strong>Deployment and adoption:</strong> users bypass citations because they slow the task. Improve adoption without weakening trust controls.</li></ol></section>
  <section><h2>Default 14-18 week pacing</h2><p>Weeks 1-2: orientation and foundations. Weeks 3-4: grounded retrieval. Week 5: controlled workflows. Weeks 6-8: production boundaries. Weeks 9-10: enterprise hardening. Weeks 11-12: portfolio gate. Weeks 13-14: deployment and feedback. Weeks 15-18 are specialization or buffer. Use the 10-12 week agentic track above when senior engineering fundamentals make the diff-review treatment appropriate.</p></section>
  <section><h2>Optional extension briefs</h2><div class="grid"><article class="card"><h3>Multimodal documents</h3><p>Add one scanned or image-rich source. Preserve provenance, authorization, extraction confidence, citations, and modality-specific eval cases.</p></article><article class="card"><h3>Vision input</h3><p>Add one image-triage task with consent, retention, unsupported-content behavior, and calibrated human review.</p></article><article class="card"><h3>Voice/realtime</h3><p>Add turn-taking, interruption, latency budgets, confirmation before action, transcript policy, and replayable evals.</p></article><article class="card"><h3>Local/open model</h3><p>Repeat one fixed task and compare quality, hardware, privacy, latency, operations, and model-update responsibility.</p></article><article class="card"><h3>Fine-tuning experiment</h3><p>Only after a stable task and baseline: split suitable data, define success first, compare against prompt/retrieval/tool alternatives, and document rollback.</p></article></div></section>
  <section id="completion"><h2>Final completion gate</h2><div class="callout"><ul><li>All core lesson contracts and stage gates are complete; every Stage 2+ bundle links deterministic evidence plus a real-model trace.</li><li>The flagship workflow is driven by real model tool proposals through application-owned policy, approval, and idempotency gates.</li><li>A clean checkout can run representative tests; an API-key checkout can run real triage and agent paths.</li><li>The learner has a LangGraph/Postgres build with a level-3+ decision record, a working least-scope MCP server, a hosted OTLP eval gate, and measured context compaction.</li><li>The public proof package includes repo, case-study README, hosted/auth-gated demo, 3-minute video, and one technical deep dive.</li><li>The role-proof matrix is derived from 15-20 dated live postings, and every row cites a source.</li><li>The learner can show a failed real run, diagnose it, change the system, and explain the measured result.</li></ul></div></section>
  <footer>Source review: ${reviewed}. Source of truth: <code>assets/curriculum.mjs</code>. Companion references: <a href="../reference/ai-engineering-glossary.html">glossary</a>, <a href="../reference/agent-runtime-reference.html">agent runtime</a>, <a href="../reference/agentic-workflow-reference.html">workflow engineering</a>, <a href="../reference/ai-engineering-job-readiness.html">job readiness</a>, and <a href="../reference/ai-agent-security-reference.html">AI agent security</a>.</footer>
  </main></body></html>`;
}

function lessonCard(lesson, label = lesson.status, prefix = "") {
  return `<a class="lesson" href="${prefix}${lesson.href}"><span class="number">${lesson.id} · ${escapeHtml(label)} · ${lesson.depth}</span><h3>${escapeHtml(lesson.title)}</h3><p>${lesson.readingMinutes} min read + ${lesson.buildMinutes} min build</p><code>${escapeHtml(lesson.artifact)}</code></a>`;
}

function referenceCard(href, title, copy) {
  return `<a class="lesson reference" href="${href}"><span class="number">Reference</span><h3>${title}</h3><p>${copy}</p></a>`;
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function indexCss() {
  return `:root{color-scheme:dark;--ink:#b7cdd6;--muted:#9bb6c2;--line:#2c4d60;--paper:#1c3648;--panel:#1e3e50;--teal:#8abab2;--blue:#8eb8ca;--amber:#c4a574}*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:var(--paper);line-height:1.55}main{max-width:1120px;margin:auto;padding:38px 22px 64px}header{padding-bottom:26px;border-bottom:2px solid var(--line)}h1{max-width:900px;margin:0;font-size:clamp(2.2rem,6vw,4.8rem);line-height:1.02}h2{margin:0;font-size:clamp(1.35rem,3vw,2rem)}h3{margin:0 0 8px}p{margin:8px 0}.lede{max-width:780px;color:var(--muted);font-size:1.08rem}.eyebrow,.number{color:var(--teal);font-size:.76rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase}.actions,.legend{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.actions a,.legend span{padding:9px 12px;border-radius:999px;font-weight:700}.actions a{color:#d7e6ee;background:#2f5a6c;text-decoration:none}.legend span{border:1px solid var(--line);background:var(--panel);font-size:.86rem}.stage{margin:30px 0;padding-top:22px;border-top:1px solid var(--line)}.stage__head{display:flex;justify-content:space-between;gap:20px;align-items:end}.workload{white-space:nowrap;color:var(--muted);font-weight:700}.gate{max-width:900px;padding:10px 12px;border-left:4px solid var(--amber);background:#2c3428}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:12px;margin-top:14px}.lesson{display:block;min-height:170px;padding:17px;border:1px solid var(--line);border-top:5px solid var(--teal);border-radius:8px;color:inherit;background:var(--panel);text-decoration:none}.lesson:hover{border-color:var(--blue);box-shadow:0 10px 26px rgba(8, 20, 30, .22)}.lesson p,.lesson code{color:var(--muted);font-size:.9rem}.reference{border-top-color:#b0a0c8}footer{margin-top:34px;padding-top:18px;border-top:2px solid var(--line);color:var(--muted)}@media(max-width:650px){main{padding:26px 16px 46px}.stage__head{display:block}.lesson{min-height:0}}`;
}

function hubCss() {
  return `:root {
  color-scheme: dark;
  --ink: #b7cdd6;
  --muted: #9bb6c2;
  --line: #2c4d60;
  --paper: #1c3648;
  --panel: #1e3e50;
  --ai: #8eb8ca;
  --vpn: #8abab2;
  --foam: #a3c2be;
  --deep: #173044;
}
* { box-sizing: border-box; }
html { background: var(--paper); }
body {
  margin: 0;
  min-height: 100vh;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif;
  color: var(--ink);
  background:
    radial-gradient(ellipse 70% 42% at 8% -8%, rgba(56, 130, 150, .22), transparent 58%),
    radial-gradient(ellipse 55% 36% at 100% 0%, rgba(70, 140, 130, .14), transparent 52%),
    linear-gradient(180deg, #214258 0%, #1c3648 46%, #1a3344 100%);
  line-height: 1.55;
}
::selection { background: rgba(126, 179, 171, .35); color: #e7f2f4; }
main { max-width: 1180px; margin: auto; padding: 52px 24px 72px; }
header { max-width: 980px; padding: 24px 0 42px; }
h1 { margin: 0; max-width: 940px; font-size: clamp(2.6rem, 7vw, 5.8rem); line-height: .98; letter-spacing: -.055em; }
h2 { margin: 0; font-size: clamp(1.65rem, 3vw, 2.5rem); letter-spacing: -.025em; }
h3 { margin: 3px 0 8px; font-size: clamp(1.35rem, 2.5vw, 2rem); line-height: 1.15; }
.eyebrow, .track__status {
  margin: 0 0 10px;
  color: var(--foam);
  font-size: .76rem;
  font-weight: 850;
  letter-spacing: .09em;
  text-transform: uppercase;
}
.lede { max-width: 800px; margin: 22px 0 0; color: var(--muted); font-size: 1.12rem; }
.section-head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 24px;
  padding: 24px 0 16px;
  border-top: 1px solid var(--line);
}
.hint { margin: 0; color: var(--muted); font-weight: 650; }
.track-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.track {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 18px;
  min-height: 390px;
  padding: 26px;
  border: 1px solid var(--line);
  border-radius: 18px;
  color: inherit;
  background: linear-gradient(180deg, #23485c, #1e3e50);
  box-shadow: 0 14px 32px rgba(8, 20, 30, .22);
  text-decoration: none;
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.track:hover { transform: translateY(-3px); }
.track--ai:hover { border-color: rgba(126, 171, 192, .7); }
.track--vpn:hover { border-color: rgba(126, 179, 171, .7); }
.track:focus-visible { outline: 3px solid rgba(163, 194, 190, .8); outline-offset: 3px; }
.track--ai { border-top: 8px solid var(--ai); }
.track--vpn { border-top: 8px solid var(--vpn); }
.track__number {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  color: #d5e6ec;
  background: #2a5568;
  font-weight: 850;
}
.track p { color: var(--muted); }
.track ul { padding-left: 20px; }
.track li + li { margin-top: 5px; }
.track__cta { position: absolute; right: 26px; bottom: 24px; font-weight: 850; }
.track--ai .track__cta { color: var(--ai); }
.track--vpn .track__cta { color: var(--vpn); }
.method {
  margin-top: 54px;
  padding: 32px;
  border: 1px solid var(--line);
  border-radius: 18px;
  color: var(--ink);
  background: #173244;
}
.method .eyebrow { color: var(--foam); }
.method h2 { color: var(--ink); }
.method-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px; margin-top: 24px; }
.method article { border-top: 1px solid #31586a; padding-top: 16px; }
.method article span { color: var(--foam); font-weight: 850; }
.method article h3 { font-size: 1rem; }
.method article p { margin: 6px 0 0; color: var(--muted); font-size: .9rem; }
footer { margin-top: 38px; color: var(--muted); }
@media (max-width: 780px) {
  main { padding: 30px 16px 50px; }
  .section-head { display: block; }
  .hint { margin-top: 8px; }
  .track-grid { grid-template-columns: 1fr; }
  .track { min-height: 350px; }
  .method-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 460px) {
  .track { grid-template-columns: 1fr; padding: 22px; }
  .track__cta { position: static; display: inline-block; margin-top: 26px; }
  .method { padding: 24px 20px; }
  .method-grid { grid-template-columns: 1fr; }
}`;
}

function courseCss() {
  return `:root{color-scheme:dark;--ink:#b7cdd6;--muted:#9bb6c2;--line:#2c4d60;--paper:#1c3648;--panel:#1e3e50;--teal:#8abab2;--blue:#8eb8ca;--amber:#c4a574}*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:var(--ink);background:var(--paper);line-height:1.6}main{max-width:1120px;margin:auto;padding:38px 22px 64px}header{padding-bottom:26px;border-bottom:2px solid var(--line)}.back,a{color:var(--blue);text-decoration-thickness:2px}.back{display:inline-block;margin-bottom:18px;font-weight:700}.eyebrow{color:var(--teal);font-size:.78rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}h1{max-width:940px;margin:0;font-size:clamp(2.2rem,6vw,4.6rem);line-height:1.02}h2{margin:0 0 12px;font-size:clamp(1.35rem,3vw,2rem)}h3{margin:0 0 8px}.lede{max-width:820px;color:var(--muted);font-size:1.08rem}section{margin:30px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:12px}.card,.callout{padding:18px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}.card{border-top:5px solid var(--teal)}.callout{border-left:5px solid var(--amber);background:#2c3428}.card p,.card ul,.callout p,.callout ul{margin-bottom:0}.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:8px}table{width:100%;border-collapse:collapse;background:var(--panel);font-size:.92rem}th,td{padding:12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{background:#2a4d60;color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.05em}tr:last-child td{border-bottom:0}.pill{display:inline-block;margin-top:5px;color:var(--teal);font-size:.72rem;font-weight:800;text-transform:uppercase}code{font-size:.86em}footer{margin-top:34px;padding-top:18px;border-top:2px solid var(--line);color:var(--muted)}@media(max-width:650px){main{padding:26px 16px 46px}}@media print{body{background:#fff}.card,.callout{break-inside:avoid}}`;
}
