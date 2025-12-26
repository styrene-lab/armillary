/**
 * LocalOrbitalDataAPI
 *
 * Browser-side implementation of OrbitalDataAPI.
 * Fetches TLE data from Celestrak and runs SGP4 propagation locally.
 */

import {
  twoline2satrec,
  propagate,
  gstime,
  eciToGeodetic,
  EciVec3,
  SatRec,
} from "satellite.js";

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

interface TLERecord {
  name: string;
  line1: string;
  line2: string;
}

interface SatelliteRecord {
  id: number;
  name: string;
  satrec: SatRec;
  constellation?: string;
}

const CELESTRAK_BASE = "https://celestrak.org/NORAD/elements/gp.php";

const CONSTELLATION_URLS: Record<string, string> = {
  starlink: `${CELESTRAK_BASE}?GROUP=starlink&FORMAT=tle`,
  iridium: `${CELESTRAK_BASE}?GROUP=iridium&FORMAT=tle`,
  "iridium-next": `${CELESTRAK_BASE}?GROUP=iridium-NEXT&FORMAT=tle`,
  oneweb: `${CELESTRAK_BASE}?GROUP=oneweb&FORMAT=tle`,
  globalstar: `${CELESTRAK_BASE}?GROUP=globalstar&FORMAT=tle`,
  orbcomm: `${CELESTRAK_BASE}?GROUP=orbcomm&FORMAT=tle`,
};

// Constellation metadata for UI
export const CONSTELLATIONS: Array<{
  id: string;
  name: string;
  description: string;
}> = [
  { id: "starlink", name: "STARLINK", description: "SpaceX LEO broadband" },
  { id: "iridium", name: "IRIDIUM", description: "Original constellation" },
  { id: "iridium-next", name: "IRIDIUM NEXT", description: "2nd generation" },
  { id: "oneweb", name: "ONEWEB", description: "LEO broadband" },
  { id: "globalstar", name: "GLOBALSTAR", description: "Mobile satellite" },
  { id: "orbcomm", name: "ORBCOMM", description: "M2M/IoT messaging" },
];

// Callback for constellation loading progress
export type LoadProgressCallback = (
  constellation: string,
  loaded: number,
  total: number,
  status: "loading" | "complete" | "error",
) => void;

// Callback for data changes (constellation added/removed)
export type DataChangeCallback = (
  action: "added" | "removed",
  constellation: string,
  count: number,
) => void;

export class LocalOrbitalDataAPI implements OrbitalDataAPI {
  // Satellites organized by constellation for efficient add/remove
  private satellitesByConstellation: Map<string, SatelliteRecord[]> = new Map();
  private loadedConstellations: Set<string> = new Set();
  private subscribers: Map<
    PositionUpdateCallback,
    { filter: PositionFilter; intervalId: number }
  > = new Map();
  private dataChangeCallbacks: Set<DataChangeCallback> = new Set();

  async initialize(options?: InitOptions): Promise<void> {
    // Initialize can optionally load a default constellation
    if (options?.constellation) {
      await this.loadConstellation(options.constellation);
    }
  }

  /**
   * Get list of currently loaded constellations
   */
  getLoadedConstellations(): string[] {
    return Array.from(this.loadedConstellations);
  }

  /**
   * Check if a constellation is loaded
   */
  isConstellationLoaded(constellation: string): boolean {
    return this.loadedConstellations.has(constellation);
  }

  /**
   * Subscribe to data change events (constellation added/removed)
   */
  onDataChange(callback: DataChangeCallback): Unsubscribe {
    this.dataChangeCallbacks.add(callback);
    return () => {
      this.dataChangeCallbacks.delete(callback);
    };
  }

  /**
   * Add a constellation to the visualization
   */
  async addConstellation(
    constellation: string,
    onProgress?: LoadProgressCallback,
  ): Promise<number> {
    if (this.loadedConstellations.has(constellation)) {
      return this.satellitesByConstellation.get(constellation)?.length ?? 0;
    }

    const count = await this.loadConstellation(constellation, onProgress);

    // Notify listeners
    for (const callback of this.dataChangeCallbacks) {
      callback("added", constellation, count);
    }

    return count;
  }

  /**
   * Remove a constellation from the visualization
   */
  removeConstellation(constellation: string): number {
    const satellites = this.satellitesByConstellation.get(constellation);
    const count = satellites?.length ?? 0;

    if (count > 0) {
      this.satellitesByConstellation.delete(constellation);
      this.loadedConstellations.delete(constellation);

      // Notify listeners
      for (const callback of this.dataChangeCallbacks) {
        callback("removed", constellation, count);
      }
    }

    return count;
  }

  /**
   * Toggle a constellation on/off
   */
  async toggleConstellation(
    constellation: string,
    onProgress?: LoadProgressCallback,
  ): Promise<{ loaded: boolean; count: number }> {
    if (this.loadedConstellations.has(constellation)) {
      const count = this.removeConstellation(constellation);
      return { loaded: false, count };
    } else {
      const count = await this.addConstellation(constellation, onProgress);
      return { loaded: true, count };
    }
  }

  /**
   * Get all satellites across all loaded constellations
   */
  private get satellites(): SatelliteRecord[] {
    const all: SatelliteRecord[] = [];
    for (const sats of this.satellitesByConstellation.values()) {
      all.push(...sats);
    }
    return all;
  }

  /**
   * Get catalog entries for all loaded satellites
   */
  private get catalog(): CatalogEntry[] {
    return this.satellites.map((s) => ({
      id: s.id,
      name: s.name,
      constellation: s.constellation,
    }));
  }

  async getConstellations(): Promise<string[]> {
    return Object.keys(CONSTELLATION_URLS);
  }

  async getCatalog(): Promise<CatalogEntry[]> {
    return [...this.catalog];
  }

  async getPositions(
    time: Date,
    filter?: PositionFilter,
  ): Promise<SatellitePosition[]> {
    const positions: SatellitePosition[] = [];
    const gmst = gstime(time);

    let satsToProcess = this.satellites;

    // Apply filters
    if (filter) {
      if (filter.ids && filter.ids.length > 0) {
        const idSet = new Set(filter.ids);
        satsToProcess = satsToProcess.filter((s) => idSet.has(s.id));
      }
      if (filter.constellation) {
        satsToProcess = satsToProcess.filter(
          (s) => s.constellation === filter.constellation,
        );
      }
    }

    for (const sat of satsToProcess) {
      try {
        const result = propagate(sat.satrec, time);

        if (
          result.position &&
          typeof result.position !== "boolean" &&
          result.velocity &&
          typeof result.velocity !== "boolean"
        ) {
          const positionEci = result.position as EciVec3<number>;
          const velocityEci = result.velocity as EciVec3<number>;
          const geodetic = eciToGeodetic(positionEci, gmst);

          const lon = (geodetic.longitude * 180) / Math.PI;
          const lat = (geodetic.latitude * 180) / Math.PI;
          const alt = geodetic.height * 1000; // meters

          // Apply altitude filter
          if (filter?.minAltitude !== undefined && alt < filter.minAltitude) {
            continue;
          }
          if (filter?.maxAltitude !== undefined && alt > filter.maxAltitude) {
            continue;
          }

          positions.push({
            id: sat.id,
            name: sat.name,
            constellation: sat.constellation,
            coordinates: [lon, lat, alt],
            velocity: {
              x: velocityEci.x,
              y: velocityEci.y,
              z: velocityEci.z,
            },
          });
        }
      } catch {
        // Skip propagation errors
      }
    }

    return positions;
  }

  async getOrbitPath(
    satelliteId: number,
    startTime: Date,
    durationMs: number,
    numPoints: number = 180,
  ): Promise<OrbitPoint[]> {
    const satellite = this.satellites.find((s) => s.id === satelliteId);
    if (!satellite) {
      return [];
    }

    const points: OrbitPoint[] = [];
    const stepMs = durationMs / numPoints;

    for (let i = 0; i <= numPoints; i++) {
      const time = new Date(startTime.getTime() + i * stepMs);

      try {
        const result = propagate(satellite.satrec, time);
        const gmst = gstime(time);

        if (result.position && typeof result.position !== "boolean") {
          const pos = result.position as EciVec3<number>;
          const geodetic = eciToGeodetic(pos, gmst);

          const lon = (geodetic.longitude * 180) / Math.PI;
          const lat = (geodetic.latitude * 180) / Math.PI;
          const alt = geodetic.height * 1000;

          points.push({
            coordinates: [lon, lat, alt],
            time,
          });
        }
      } catch {
        // Skip errors
      }
    }

    return points;
  }

  /**
   * Get orbital period for a satellite in milliseconds
   */
  getOrbitalPeriodMs(satelliteId: number): number | null {
    const satellite = this.satellites.find((s) => s.id === satelliteId);
    if (!satellite) {
      return null;
    }

    // Mean motion is in radians per minute
    // Period = 2*PI / meanMotion (in minutes)
    const meanMotionRadPerMin = satellite.satrec.no;
    const periodMinutes = (2 * Math.PI) / meanMotionRadPerMin;
    return periodMinutes * 60 * 1000;
  }

  /**
   * Get orbital planes for a constellation
   * Groups satellites by similar RAAN (Right Ascension of Ascending Node)
   */
  async getOrbitalPlanes(
    constellation: string,
    time: Date,
    raanTolerance: number = 5,
  ): Promise<OrbitalPlane[]> {
    const satellites = this.satellitesByConstellation.get(constellation);
    if (!satellites || satellites.length === 0) {
      return [];
    }

    // Extract orbital elements from each satellite
    const satElements = satellites.map((sat) => {
      const inclinationDeg = (sat.satrec.inclo * 180) / Math.PI;
      const raanDeg = (sat.satrec.nodeo * 180) / Math.PI;
      // Semi-major axis from mean motion (km)
      const meanMotion = sat.satrec.no; // rad/min
      const mu = 398600.4418; // Earth's gravitational parameter km³/s²
      const n = meanMotion / 60; // rad/sec
      const a = Math.pow(mu / (n * n), 1 / 3); // semi-major axis km
      const altitudeKm = a - 6371; // subtract Earth radius

      return {
        sat,
        inclination: inclinationDeg,
        raan: raanDeg,
        altitude: altitudeKm * 1000, // meters
      };
    });

    // Group by RAAN (within tolerance)
    const planes: Map<
      string,
      { inclination: number; raan: number; altitude: number; count: number }
    > = new Map();

    for (const elem of satElements) {
      // Normalize RAAN to 0-360
      const normalizedRaan = ((elem.raan % 360) + 360) % 360;
      // Round to nearest tolerance bucket
      const raanBucket =
        Math.round(normalizedRaan / raanTolerance) * raanTolerance;
      const key = `${raanBucket}`;

      const existing = planes.get(key);
      if (existing) {
        // Average the values
        existing.inclination =
          (existing.inclination * existing.count + elem.inclination) /
          (existing.count + 1);
        existing.altitude =
          (existing.altitude * existing.count + elem.altitude) /
          (existing.count + 1);
        existing.count++;
      } else {
        planes.set(key, {
          inclination: elem.inclination,
          raan: raanBucket,
          altitude: elem.altitude,
          count: 1,
        });
      }
    }

    // Generate path points for each plane
    const orbitalPlanes: OrbitalPlane[] = [];
    let planeIndex = 0;

    for (const [, plane] of planes) {
      // Only include planes with multiple satellites (filter noise)
      if (plane.count < 2) continue;

      const pathPoints = this.generateOrbitalPlanePath(
        plane.inclination,
        plane.raan,
        plane.altitude,
        time,
        72, // points around the orbit
      );

      orbitalPlanes.push({
        id: `${constellation}-plane-${planeIndex++}`,
        constellation,
        inclination: plane.inclination,
        raan: plane.raan,
        altitude: plane.altitude,
        satelliteCount: plane.count,
        pathPoints,
      });
    }

    return orbitalPlanes;
  }

  /**
   * Generate path points for an orbital plane
   * Creates a circle at the given altitude, tilted by inclination and rotated by RAAN
   */
  private generateOrbitalPlanePath(
    inclinationDeg: number,
    raanDeg: number,
    altitudeM: number,
    time: Date,
    numPoints: number,
  ): Array<[number, number, number]> {
    const points: Array<[number, number, number]> = [];
    const inclination = (inclinationDeg * Math.PI) / 180;
    const raan = (raanDeg * Math.PI) / 180;
    const gmst = gstime(time);

    for (let i = 0; i <= numPoints; i++) {
      // Argument of latitude (position around orbit)
      const u = (i / numPoints) * 2 * Math.PI;

      // Position in orbital plane (perifocal coordinates)
      const xOrbit = Math.cos(u);
      const yOrbit = Math.sin(u);

      // Rotate by inclination (around x-axis of orbital plane)
      const xInclined = xOrbit;
      const yInclined = yOrbit * Math.cos(inclination);
      const zInclined = yOrbit * Math.sin(inclination);

      // Rotate by RAAN (around z-axis, Earth's polar axis)
      const xEci = xInclined * Math.cos(raan) - yInclined * Math.sin(raan);
      const yEci = xInclined * Math.sin(raan) + yInclined * Math.cos(raan);
      const zEci = zInclined;

      // Convert ECI unit vector to geodetic
      // Apply Earth rotation (GMST)
      const xEcef = xEci * Math.cos(gmst) + yEci * Math.sin(gmst);
      const yEcef = -xEci * Math.sin(gmst) + yEci * Math.cos(gmst);
      const zEcef = zEci;

      // Convert to lat/lon
      const lon = Math.atan2(yEcef, xEcef) * (180 / Math.PI);
      const lat = Math.asin(zEcef) * (180 / Math.PI);

      points.push([lon, lat, altitudeM]);
    }

    return points;
  }

  subscribe(
    filter: PositionFilter,
    callback: PositionUpdateCallback,
  ): Unsubscribe {
    // For local implementation, we don't do automatic updates
    // The caller should use the clock's onTick to drive updates
    // This is a no-op that returns an unsubscribe function
    const intervalId = 0; // placeholder
    this.subscribers.set(callback, { filter, intervalId });

    return () => {
      const sub = this.subscribers.get(callback);
      if (sub) {
        this.subscribers.delete(callback);
      }
    };
  }

  dispose(): void {
    for (const [, sub] of this.subscribers) {
      if (sub.intervalId) {
        clearInterval(sub.intervalId);
      }
    }
    this.subscribers.clear();
    this.dataChangeCallbacks.clear();
    this.satellitesByConstellation.clear();
    this.loadedConstellations.clear();
  }

  /**
   * Get total satellite count across all constellations
   */
  getTotalCount(): number {
    let count = 0;
    for (const sats of this.satellitesByConstellation.values()) {
      count += sats.length;
    }
    return count;
  }

  /**
   * Get satellite count for a specific constellation
   */
  getConstellationCount(constellation: string): number {
    return this.satellitesByConstellation.get(constellation)?.length ?? 0;
  }

  // Private methods

  private async loadConstellation(
    constellation: string,
    onProgress?: LoadProgressCallback,
  ): Promise<number> {
    const url = CONSTELLATION_URLS[constellation];
    if (!url) {
      throw new Error(`Unknown constellation: ${constellation}`);
    }

    onProgress?.(constellation, 0, 100, "loading");

    const response = await fetch(url);
    if (!response.ok) {
      onProgress?.(constellation, 0, 100, "error");
      throw new Error(`Failed to fetch TLE data: ${response.statusText}`);
    }

    const text = await response.text();
    const tleRecords = this.parseTLE(text);

    onProgress?.(constellation, 50, 100, "loading");

    const satellites: SatelliteRecord[] = [];

    for (const tle of tleRecords) {
      try {
        const satrec = twoline2satrec(tle.line1, tle.line2);
        if (satrec.error === 0) {
          const id = parseInt(satrec.satnum, 10);
          satellites.push({
            id,
            name: tle.name,
            satrec,
            constellation,
          });
        }
      } catch {
        // Skip invalid TLEs
      }
    }

    // Store satellites for this constellation
    this.satellitesByConstellation.set(constellation, satellites);
    this.loadedConstellations.add(constellation);

    onProgress?.(constellation, 100, 100, "complete");

    return satellites.length;
  }

  private parseTLE(tleText: string): TLERecord[] {
    const lines = tleText.trim().split("\n");
    const records: TLERecord[] = [];

    for (let i = 0; i < lines.length; i += 3) {
      if (i + 2 >= lines.length) break;

      const name = lines[i].trim();
      const line1 = lines[i + 1].trim();
      const line2 = lines[i + 2].trim();

      if (line1.startsWith("1 ") && line2.startsWith("2 ")) {
        records.push({ name, line1, line2 });
      }
    }

    return records;
  }
}
