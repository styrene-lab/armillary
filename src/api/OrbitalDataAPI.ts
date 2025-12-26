/**
 * OrbitalDataAPI Interface
 *
 * Defines the contract for orbital data providers.
 * Implementations may be local (browser-side SGP4) or remote (server API).
 */

import type {
  CatalogEntry,
  SatellitePosition,
  OrbitPoint,
  OrbitalPlane,
  PositionFilter,
  PositionUpdateCallback,
  Unsubscribe,
} from "./types";

export interface OrbitalDataAPI {
  /**
   * Initialize the API (load catalog, establish connections, etc.)
   */
  initialize(options?: InitOptions): Promise<void>;

  /**
   * Get available constellations
   */
  getConstellations(): Promise<string[]>;

  /**
   * Get the full catalog of tracked objects
   */
  getCatalog(): Promise<CatalogEntry[]>;

  /**
   * Get satellite positions at a specific time
   * @param time - Simulation time to query
   * @param filter - Optional filter criteria
   */
  getPositions(
    time: Date,
    filter?: PositionFilter,
  ): Promise<SatellitePosition[]>;

  /**
   * Get orbital path for a specific satellite
   * @param satelliteId - NORAD catalog ID
   * @param startTime - Start of the path
   * @param durationMs - Duration in milliseconds to propagate
   * @param numPoints - Number of points along the path
   */
  getOrbitPath(
    satelliteId: number,
    startTime: Date,
    durationMs: number,
    numPoints?: number,
  ): Promise<OrbitPoint[]>;

  /**
   * Subscribe to streaming position updates
   * @param filter - Filter criteria for positions
   * @param callback - Called when positions update
   * @returns Unsubscribe function
   */
  subscribe(
    filter: PositionFilter,
    callback: PositionUpdateCallback,
  ): Unsubscribe;

  /**
   * Get orbital planes for a constellation
   * Groups satellites by similar RAAN and inclination
   * @param constellation - Constellation ID
   * @param time - Reference time for computing plane paths
   * @param raanTolerance - Degrees tolerance for grouping RAAN (default 5)
   */
  getOrbitalPlanes(
    constellation: string,
    time: Date,
    raanTolerance?: number,
  ): Promise<OrbitalPlane[]>;

  /**
   * Clean up resources
   */
  dispose(): void;
}

export interface InitOptions {
  constellation?: string;
  preloadCatalog?: boolean;
}
