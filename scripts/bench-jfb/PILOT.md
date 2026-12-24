# Application performance pilot

Generate a schedule with `node scripts/bench-jfb/pilot.mjs 42871`. Check the generator
with `node --test scripts/bench-jfb/pilot.test.mjs`. The output contains orders for
112 sessions, one seven-stack comparison per session. A session uses one machine,
browser, network profile, scenario and cache condition. Use a distinct recorded seed
for each machine and profile. Save the original JSON before running a session.

This pilot estimates variability and tests feasibility. Keep its samples out of the
confirmatory analysis. The official keyed benchmark has its own driver and answers
a separate question about DOM operations.

## Workloads for review

| Application | Required behaviour | Proposed primary measure |
| --- | --- | --- |
| Form and search | Edit and reset a 500-field form, then search 10,000 options. Resolve remote replies out of order. Check that the selected option, focus and accessible count agree. | Input to first correct painted option list |
| Overlays | Open a picker in a modal, scroll two containers, move the anchor 40 CSS pixels, shrink it from 290 to 185 pixels and close with Escape. Check focus restoration. | Time to a correct anchored frame after the move |
| Grid and reorder | Patch a different record while editing, keep the draft, sort 100,000 rows and move one item between lists of 1,000 by pointer and keyboard. Validate order, identities and totals. | Sort input to first correct painted window |
| Session | Visit a list, open a detail, edit, save and return 100 times. Exercise direct and internal navigation separately. Check persistence, listener counts and retained nodes. | Click to first usable editor, summarised per session |

## Run conditions

- Freeze each implementation and its production lockfile after idiomatic review by a
  maintainer familiar with the stack. Match visible styling, semantics, data, endpoints,
  errors and accessibility. Record hydration, server rendering and virtualisation as
  separate configurations. Publish any feature gap.
- Give every stack a clean profile. For warm runs perform a recorded priming navigation
  in that profile first. Check actual cache hits. Keep auth and synthetic data equivalent.
  Do not share browser caches between stacks.
- Include the session number, order, seed, machine, OS, power and thermal state, browser
  version, display rate, network, build digest and source revision in every trace.
  Collect resource bytes by type, requests, long tasks, dropped frames, memory and
  server load alongside the primary measure. Retain the trace of the final correct frame.
- Preserve failures and timeouts with their causes. A faster incorrect result fails the
  functional comparison. A missing measurement remains missing. Do not select only the
  fastest repetitions, successful devices or favourable scenarios.

## Before the confirmatory run

Before collecting results, record the application reviews, conflicts of interest, primary
metrics, meaningful effect sizes, timeout policy, regression limits, sample sizes,
weights and correction for multiple comparisons. Treat independent sessions as the
sampling units. Compare paired outcomes with simultaneous 95% intervals. Publish
losses and inconclusive results together with any advantages.

Run desktop and physical phone separately. Assess human and agent usability in separate
sessions with frozen tasks and tools, recording first-attempt success, corrections,
time, cost and false successes. Split documentation alone from documentation plus
skills. Report these as internal comparisons and record the hardware and build used
for each repetition.

## Checking a completed pilot

Keep one UTF-8 JSON array of observations per saved schedule, in execution order.
Use an opaque trace ID unique to the observation. Keep machine and build metadata
in the associated trace. Record `ms` only for an `ok` result that passed the functional
checks. For `timeout`, `incorrect` or `error`, record a short `reason` and keep any
elapsed time in the trace. Use synthetic data throughout. An example of a single
observation, with the schedule fields filled from the slot being measured, is

```json
{"session":1,"scenario":"form-search","cache":"cold","stack":"pdx","trace":"t001","status":"ok","ms":123.4}
```

Run `node scripts/bench-jfb/audit-pilot.mjs pilot.json observations.json` to check
the schedule and produce a JSON summary. The command rejects a missing, repeated
or misplaced observation. A recorded failure remains a valid observation and is
listed in the output. Inspect `failures` before using the per-condition medians.
A group without a successful observation has a null median. The command checks
trace IDs only. Reviewers must check the actual traces and the functional results.
Run `node --test scripts/bench-jfb/pilot.test.mjs scripts/bench-jfb/audit-pilot.test.mjs`
to exercise both tools.
