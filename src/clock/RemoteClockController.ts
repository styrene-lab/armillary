/**
 * RemoteClockController
 *
 * Stub implementation for future server-authoritative clock.
 * Will connect via WebSocket to receive clock state from server.
 */

import type { ClockController } from './ClockController';
import type {
  ClockState,
  ClockCommand,
  ClockTickCallback,
  ClockStateChangeCallback,
  Unsubscribe,
} from './types';

export interface RemoteClockOptions {
  serverUrl: string;
  sessionId?: string;
}

export class RemoteClockController implements ClockController {
  private options: RemoteClockOptions;
  private state: ClockState;
  private tickCallbacks: Set<ClockTickCallback> = new Set();
  private stateChangeCallbacks: Set<ClockStateChangeCallback> = new Set();
  // private ws: WebSocket | null = null;

  constructor(options: RemoteClockOptions) {
    this.options = options;

    // Initialize with placeholder state until connected
    const now = new Date();
    this.state = {
      simTime: now,
      rate: 1,
      isPaused: true, // Paused until server provides state
      epoch: now,
      lastUpdate: now,
    };
  }

  getState(): ClockState {
    return { ...this.state };
  }

  sendCommand(command: ClockCommand): void {
    // TODO: Send command to server via WebSocket
    // this.ws?.send(JSON.stringify({ type: 'clock_command', command }));
    console.log('[RemoteClockController] sendCommand (stub):', command);
  }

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
    // TODO: Connect to WebSocket server
    // this.connect();
    console.log('[RemoteClockController] start (stub) - would connect to:', this.options.serverUrl);
  }

  stop(): void {
    // TODO: Disconnect from WebSocket
    // this.ws?.close();
    console.log('[RemoteClockController] stop (stub)');
  }

  dispose(): void {
    this.stop();
    this.tickCallbacks.clear();
    this.stateChangeCallbacks.clear();
  }

  // Future implementation:
  // private connect(): void {
  //   this.ws = new WebSocket(this.options.serverUrl);
  //   this.ws.onmessage = (event) => {
  //     const message = JSON.parse(event.data);
  //     if (message.type === 'clock_state') {
  //       this.state = {
  //         ...message.state,
  //         simTime: new Date(message.state.simTime),
  //         epoch: new Date(message.state.epoch),
  //         lastUpdate: new Date(),
  //       };
  //       this.notifyTick();
  //       this.notifyStateChange();
  //     }
  //   };
  // }
}
