/**
 * Shared types for the Orbital Data API
 */

/**
 * Catalog entry representing a tracked space object
 */
export interface CatalogEntry {
  id: number; // NORAD catalog ID
  name: string;
  constellation?: string;
  objectType?: ObjectType;
}

export type ObjectType = "payload" | "rocket_body" | "debris" | "unknown";

/**
 * Position of a satellite at a specific time
 * Coordinates are geodetic: [longitude, latitude, altitude]
 */
export interface SatellitePosition {
  id: number;
  name: string;
  constellation?: string;
  coordinates: [number, number, number]; // [lon (deg), lat (deg), alt (m)]
  velocity?: {
    x: number;
    y: number;
    z: number;
  };
}

/**
 * Point along an orbital path
 */
export interface OrbitPoint {
  coordinates: [number, number, number]; // [lon, lat, alt]
  time: Date;
}

/**
 * Filter criteria for position queries
 */
export interface PositionFilter {
  constellation?: string;
  ids?: number[];
  minAltitude?: number; // meters
  maxAltitude?: number; // meters
  objectTypes?: ObjectType[];
}

/**
 * Subscription callback for streaming position updates
 */
export type PositionUpdateCallback = (positions: SatellitePosition[]) => void;

/**
 * Unsubscribe function returned by subscribe()
 */
export type Unsubscribe = () => void;

/**
 * Orbital plane representation
 * Represents a group of satellites sharing similar orbital parameters
 */
export interface OrbitalPlane {
  /** Unique identifier for this plane within a constellation */
  id: string;

  /** Constellation this plane belongs to */
  constellation: string;

  /** Inclination in degrees */
  inclination: number;

  /** Right Ascension of Ascending Node in degrees */
  raan: number;

  /** Mean altitude in meters */
  altitude: number;

  /** Number of satellites in this plane */
  satelliteCount: number;

  /** Pre-computed path points for rendering [lon, lat, alt][] */
  pathPoints: Array<[number, number, number]>;
}
