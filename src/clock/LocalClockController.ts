/**
 * LocalClockController
 *
 * Browser-side implementation of ClockController.
 * Manages simulation time locally using requestAnimationFrame.
 */

import type { ClockController } from './ClockController';
import type {
  ClockState,
  ClockCommand,
  ClockTickCallback,
  ClockStateChangeCallback,
  Unsubscribe,
} from './types';

export class LocalClockController implements ClockController {
  private state: ClockState;
  private tickCallbacks: Set<ClockTickCallback> = new Set();
  private stateChangeCallbacks: Set<ClockStateChangeCallback> = new Set();
  private animationFrameId: number | null = null;
  private lastFrameTime: number = 0;
  private isRunning: boolean = false;

  constructor(initialTime?: Date) {
    const now = initialTime ?? new Date();
    this.state = {
      simTime: new Date(now),
      rate: 1,
      isPaused: false,
      epoch: new Date(now),
      lastUpdate: new Date(),
    };
  }

  getState(): ClockState {
    return { ...this.state };
  }

  sendCommand(command: ClockCommand): void {
    switch (command.type) {
      case 'play':
        this.state.isPaused = false;
        break;
      case 'pause':
        this.state.isPaused = true;
        break;
      case 'toggle':
        this.state.isPaused = !this.state.isPaused;
        break;
      case 'setRate':
        this.state.rate = command.rate;
        break;
      case 'seekTo':
        this.state.simTime = new Date(command.time);
        break;
      case 'seekRelative':
        this.state.simTime = new Date(
          this.state.simTime.getTime() + command.offsetMs
        );
        break;
      case 'reset':
        this.state.simTime = new Date(this.state.epoch);
        this.state.isPaused = false;
        this.state.rate = 1;
        break;
    }

    this.state.lastUpdate = new Date();
    this.notifyStateChange();
  }

  // Convenience methods
  play(): void {
    this.sendCommand({ type: 'play' });
  }

  pause(): void {
    this.sendCommand({ type: 'pause' });
  }

  toggle(): void {
    this.sendCommand({ type: 'toggle' });
  }

  setRate(rate: number): void {
    this.sendCommand({ type: 'setRate', rate });
  }

  seekTo(time: Date): void {
    this.sendCommand({ type: 'seekTo', time });
  }

  seekRelative(offsetMs: number): void {
    this.sendCommand({ type: 'seekRelative', offsetMs });
  }

  reset(): void {
    this.sendCommand({ type: 'reset' });
  }

  onTick(callback: ClockTickCallback): Unsubscribe {
    this.tickCallbacks.add(callback);
    return () => this.tickCallbacks.delete(callback);
  }

  onStateChange(callback: ClockStateChangeCallback): Unsubscribe {
    this.stateChangeCallbacks.add(callback);
    return () => this.stateChangeCallbacks.delete(callback);
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastFrameTime = performance.now();
    this.tick();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  dispose(): void {
    this.stop();
    this.tickCallbacks.clear();
    this.stateChangeCallbacks.clear();
  }

  private tick = (): void => {
    if (!this.isRunning) return;

    const now = performance.now();
    const deltaMs = now - this.lastFrameTime;
    this.lastFrameTime = now;

    // Advance simulation time if not paused
    if (!this.state.isPaused) {
      const simDeltaMs = deltaMs * this.state.rate;
      this.state.simTime = new Date(this.state.simTime.getTime() + simDeltaMs);
      this.state.lastUpdate = new Date();
    }

    // Notify tick subscribers
    this.notifyTick();

    // Schedule next frame
    this.animationFrameId = requestAnimationFrame(this.tick);
  };

  private notifyTick(): void {
    const state = this.getState();
    for (const callback of this.tickCallbacks) {
      callback(state);
    }
  }

  private notifyStateChange(): void {
    const state = this.getState();
    for (const callback of this.stateChangeCallbacks) {
      callback(state);
    }
  }
}
