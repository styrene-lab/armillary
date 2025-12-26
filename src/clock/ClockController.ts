/**
 * ClockController Interface
 *
 * Defines the contract for simulation clock providers.
 * Implementations may be local (browser-side) or remote (server authority).
 */

import type {
  ClockState,
  ClockCommand,
  ClockTickCallback,
  ClockStateChangeCallback,
  Unsubscribe,
} from './types';

export interface ClockController {
  /**
   * Get current clock state
   */
  getState(): ClockState;

  /**
   * Send a command to the clock
   */
  sendCommand(command: ClockCommand): void;

  // Convenience methods (delegate to sendCommand)
  play(): void;
  pause(): void;
  toggle(): void;
  setRate(rate: number): void;
  seekTo(time: Date): void;
  seekRelative(offsetMs: number): void;
  reset(): void;

  /**
   * Subscribe to tick events (called each animation frame when not paused)
   * @param callback - Called with current state on each tick
   * @returns Unsubscribe function
   */
  onTick(callback: ClockTickCallback): Unsubscribe;

  /**
   * Subscribe to state change events (rate change, pause, seek, etc.)
   * @param callback - Called when state changes
   * @returns Unsubscribe function
   */
  onStateChange(callback: ClockStateChangeCallback): Unsubscribe;

  /**
   * Start the clock (begin tick loop)
   */
  start(): void;

  /**
   * Stop the clock (end tick loop)
   */
  stop(): void;

  /**
   * Clean up resources
   */
  dispose(): void;
}
