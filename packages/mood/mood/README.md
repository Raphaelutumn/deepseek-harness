# @deepseek-ai/dsh-mood

A tiny behavioral mood indicator for AI coding agents. It observes a session's
behavior — consecutive failures, repeated tool calls, and high activity — and
folds those signals into a compact four-state Mood snapshot that a client or
CLI consumer can surface as a low-friction status light.

## Service

The plugin exposes `ctx.mood.snapshot(session)`, returning a `MoodSnapshot`:

```ts
{
  mood: 'GOOD' | 'CONFUSED' | 'FRUSTRATED' | 'OVERWHELMED'
  why?: string          // fixed short reason on an abnormal change or recovery
  transition: 'upgrade' | 'recover' | 'none'
  journey: Mood[]       // session-level trajectory, truncated
  at: number            // wall time (ms) of the last observation
}
```

It also emits a global `mood/change(session, snapshot)` event whenever a
session's Mood snapshot visibly changes.

## Behavior engine

`src/engine.ts` is a pure, framework-free `MoodEngine` that folds an
observation stream into snapshots. Decisions follow a fixed priority
`OVERWHELMED > FRUSTRATED > CONFUSED > GOOD`; the "why" is always derived from
an actually observed signal and uses fixed templates (no LLM). Recovery is
deliberately conservative: leaving a negative Mood requires
`stableSuccessesToRecover` consecutive successful tool results, and a repeated
change is suppressed until `changeCooldownMs` elapses, so the indicator does
not flip on single success/failure alternation.

## Config

All thresholds are validated (`Config` on the plugin and
`validateMoodConfig` on the engine) as positive integers and default to:

| Key | Default | Meaning |
|---|---|---|
| `confusedRepeatThreshold` | 3 | tool occurrences that establish CONFUSED |
| `frustratedFailureThreshold` | 3 | consecutive failures that establish FRUSTRATED |
| `overwhelmedSignalCount` | 3 | distinct abnormal signals past threshold for OVERWHELMED |
| `changeCooldownMs` | 60_000 | suppress a repeated change reason within this window |
| `stableSuccessesToRecover` | 2 | consecutive successes required to return to GOOD |
| `journeyMaxLength` | 8 | journey length before oldest entries drop |
| `repetitionWindow` | 12 | retained recent tool calls for repetition detection |
| `highActivityThreshold` | 4 | window tool-call count for the activity signal |

## Extension points and behavior

- **Ingestion**: listens to the scoped `session/event` append feed; the
  `tool/call` name is correlated to the `tool/result` `callId` so failure
  results carry the real tool name.
- **Observability**: `ctx.mood` service + `mood/change` event.
- **No loop/tool influence**: the plugin is an observer only; it never vetoes,
  rewrites, or adds model-facing context.

## Model Experience

None, as the plugin only observes already-logged session events and folds them into a client-facing Mood snapshot, touching no prompt, message, schema, stream, or tool result.

#### KV Cache effect

Independent: the plugin adds no tokens to any request and changes nothing the model sees, so it does not invalidate an existing reusable prefix.

## Known Limitations and Deferred Work

- **In-memory only** — a session resumed from persistence starts with a fresh
  engine (no long-term Mood history); later Moods are the accepted cost.
- **Client status light deferred** — the `ctx.mood` service and `mood/change`
  event are the integration contract; the browser-side status-light UI that
  renders the snapshot into a session-header slot is the next increment.
- **Consecutive-failure signal is call-level, not progress-level** — Mood is a
  behavior classification, not a measurement of task progress; the default
  thresholds are tuned for interactive sessions and may need per-task iteration.
