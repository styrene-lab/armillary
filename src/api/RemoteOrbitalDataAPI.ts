/**
 * RemoteOrbitalDataAPI
 *
 * Stub implementation for future server-side propagation API.
 * Will connect via REST/WebSocket to fetch positions from server.
 */

import type { OrbitalDataAPI, InitOptions } from "./OrbitalDataAPI";
import type {
  CatalogEntry,
  SatellitePosition,
  OrbitPoint,
  OrbitalPlane,
  PositionFilter,
  PositionUpdateCallback,
  Unsubscribe,
} from "./types";

export interface RemoteAPIOptions {
  baseUrl: string;
  wsUrl?: string;
  authToken?: string;
}

export class RemoteOrbitalDataAPI implements OrbitalDataAPI {
  private options: RemoteAPIOptions;
  private catalog: CatalogEntry[] = [];
  // private ws: WebSocket | null = null;

  constructor(options: RemoteAPIOptions) {
    this.options = options;
  }

  getBaseUrl(): string {
    return this.options.baseUrl;
  }

  async initialize(options?: InitOptions): Promise<void> {
    // TODO: Fetch catalog from server
    // const response = await fetch(`${this.options.baseUrl}/v1/catalog`);
    // this.catalog = await response.json();
    console.log("[RemoteOrbitalDataAPI] initialize (stub):", options);
  }

  async getConstellations(): Promise<string[]> {
    // TODO: Fetch from server
    // const response = await fetch(`${this.options.baseUrl}/v1/constellations`);
    // return response.json();
    console.log("[RemoteOrbitalDataAPI] getConstellations (stub)");
    return [];
  }

  async getCatalog(): Promise<CatalogEntry[]> {
    return [...this.catalog];
  }

  async getPositions(
    time: Date,
    filter?: PositionFilter,
  ): Promise<SatellitePosition[]> {
    // TODO: Fetch from server
    // const params = new URLSearchParams({
    //   t: time.toISOString(),
    //   ...filter,
    // });
    // const response = await fetch(
    //   `${this.options.baseUrl}/v1/positions?${params}`
    // );
    // return response.json();
    console.log("[RemoteOrbitalDataAPI] getPositions (stub):", time, filter);
    return [];
  }

  async getOrbitPath(
    satelliteId: number,
    _startTime: Date,
    _durationMs: number,
    _numPoints?: number,
  ): Promise<OrbitPoint[]> {
    // TODO: Fetch from server
    // const response = await fetch(`${this.options.baseUrl}/v1/orbit`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({
    //     satelliteId,
    //     startTime: _startTime.toISOString(),
    //     durationMs: _durationMs,
    //     numPoints: _numPoints,
    //   }),
    // });
    // return response.json();
    console.log("[RemoteOrbitalDataAPI] getOrbitPath (stub):", satelliteId);
    return [];
  }

  subscribe(
    _filter: PositionFilter,
    _callback: PositionUpdateCallback,
  ): Unsubscribe {
    // TODO: Connect to WebSocket for streaming updates
    // this.ws = new WebSocket(this.options.wsUrl);
    // this.ws.onmessage = (event) => {
    //   const positions = JSON.parse(event.data);
    //   callback(positions);
    // };
    console.log("[RemoteOrbitalDataAPI] subscribe (stub):", _filter);
    return () => {
      // this.ws?.close();
      console.log("[RemoteOrbitalDataAPI] unsubscribe (stub)");
    };
  }

  async getOrbitalPlanes(
    constellation: string,
    _time: Date,
    _raanTolerance?: number,
  ): Promise<OrbitalPlane[]> {
    // TODO: Fetch from server
    console.log(
      "[RemoteOrbitalDataAPI] getOrbitalPlanes (stub):",
      constellation,
    );
    return [];
  }

  dispose(): void {
    // this.ws?.close();
    this.catalog = [];
    console.log("[RemoteOrbitalDataAPI] dispose (stub)");
  }
}
