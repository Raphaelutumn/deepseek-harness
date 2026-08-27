/**
 * The `mood` session-projection unit: a pure fold of session events into the
 * four-state Mood view the browser reads via `useProjection('mood')`.
 *
 * The fold reuses the pure engine (see `./engine.ts`) — `applyMoodEvent` →
 * {@link initMoodState}, `viewMoodProjection` → the wire payload — so the host
 * projection, the `ctx.mood` service, and the `mood/change` event all derive
 * from ONE fold, with no duplicated logic.
 *
 * @module @deepseek-ai/dsh-mood/projection
 */

import { z } from 'zod'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import {
  initMoodState,
  applyMoodEvent,
  viewMoodProjection,
  type MoodChange,
  type MoodConfig,
  type MoodProjection,
  type MoodState,
  type Transition,
} from './engine.ts'

export const MOOD_PROJECTION_KEY = 'mood'

// Marks this file a module so the declaration below AUGMENTS the projection
// tables instead of declaring an ambient module.
export {}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionStateMap {
    /** The fold state behind the `mood` projection. */
    mood: MoodState
  }
  interface SessionProjectionMap {
    /** Four-state behavioral mood and its change hint; see {@link MoodProjection}. */
    mood: MoodProjection
  }
}

const transitionSchema = z.enum(['upgrade', 'recover', 'none'])

const moodSchema = z.enum(['GOOD', 'CONFUSED', 'FRUSTRATED', 'OVERWHELMED'])

/**
 * Validates the `mood` fold state before a persisted-cache row seeds it. The
 * schema checks every persisted field at runtime; its type is declared as
 * {@link ZodType}<{@link MoodState}> because several fold fields are
 * `| undefined`, which zod 4's object output models as optional props and the
 * projection seam's `ZodType<S>` requires under exact optional properties.
 */
const moodStateSchema = z.object({
  consecutiveFailures: z.number().int().nonnegative(),
  consecutiveSuccesses: z.number().int().nonnegative(),
  toolCallCount: z.number().int().nonnegative(),
  recentTools: z.array(z.string()),
  pendingCalls: z.record(z.string(), z.string()),
  lastChange: z.object({
    transition: transitionSchema,
    why: z.string().optional(),
    at: z.number(),
  }).nullable(),
  lastAbnormalWhy: z.string().optional(),
  lastAbnormalWhyAt: z.number(),
  lastMood: moodSchema,
  journey: z.array(moodSchema),
}).strict() as unknown as z.ZodType<MoodState>

/** Validates the `mood` wire payload (the `view` output) before it leaves the host. */
const moodProjectionSchema = z.object({
  mood: moodSchema,
  change: z.object({
    transition: transitionSchema,
    why: z.string().nullable(),
    at: z.number(),
  }).nullable(),
  journey: z.array(moodSchema),
}).strict()

/**
 * Build the `mood` projection unit bound to a resolved engine config.
 * @param config - the plugin's resolved mood thresholds.
 * @returns a {@link ProjectionDefinition} over {@link MoodState}.
 */
export function makeMoodProjectionDefinition(config: MoodConfig) {
  return {
    key: MOOD_PROJECTION_KEY,
    stateVersion: 1,
    stateSchema: moodStateSchema,
    init: () => initMoodState(),
    apply: (state, event) => applyMoodEvent(state, event, config),
    wire: {
      viewSchema: moodProjectionSchema,
      view: viewMoodProjection,
    },
  } satisfies ProjectionDefinition<'mood', MoodState>
}

/** Re-export for consumers that need the schema pieces statically. */
export type { MoodChange, MoodProjection, Transition }
