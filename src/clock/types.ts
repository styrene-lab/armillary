/**
 * Shared types for the Clock Controller
 */

/**
 * Current state of the simulation clock
 */
export interface ClockState {
  /** Current simulation time */
  simTime: Date;

  /** Playback rate: 1 = realtime, 10 = 10x, 0 = paused, -1 = reverse */
  rate: number;

  /** Whether the clock is paused */
  isPaused: boolean;

  /** Reference epoch for reset (typically "now" when session started) */
  epoch: Date;

  /** Wall-clock time of last update */
  lastUpdate: Date;
}

/**
 * Commands that can be sent to the clock controller
 */
export type ClockCommand =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'toggle' }
  | { type: 'setRate'; rate: number }
  | { type: 'seekTo'; time: Date }
  | { type: 'seekRelative'; offsetMs: number }
  | { type: 'reset' };

/**
 * Callback for clock tick events
 */
export type ClockTickCallback = (state: ClockState) => void;

/**
 * Callback for clock state changes (rate, pause, etc.)
 */
export type ClockStateChangeCallback = (state: ClockState) => void;

/**
 * Unsubscribe function
 */
export type Unsubscribe = () => void;

/**
 * Predefined playback rates
 */
export const PLAYBACK_RATES = [
  { label: '-10x', value: -10 },
  { label: '-1x', value: -1 },
  { label: '0.1x', value: 0.1 },
  { label: '1x', value: 1 },
  { label: '10x', value: 10 },
  { label: '60x', value: 60 },
  { label: '600x', value: 600 },
] as const;
