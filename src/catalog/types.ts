/**
 * Space Object Catalog Types
 *
 * Defines the interface boundary for retrieving detailed metadata
 * about space objects from various catalog sources.
 */

/**
 * Object type classification
 */
export type SpaceObjectType = "PAY" | "R/B" | "DEB" | "UNK";

/**
 * Operational status codes from SATCAT
 * + : Operational
 * - : Non-operational
 * P : Partially operational
 * B : Backup/Standby
 * S : Spare
 * X : Extended Mission
 * D : Decayed
 * ? : Unknown
 */
export type OperationalStatus = "+" | "-" | "P" | "B" | "S" | "X" | "D" | "?";

/**
 * Orbit type classification
 */
export type OrbitType = "ORB" | "LAN" | "IMP" | "DOC" | "R/T";

/**
 * Orbit center (what body the object orbits)
 */
export type OrbitCenter = "EA" | "MO" | "SU" | "MA" | "JU" | "SA" | "UR" | "NE";

/**
 * Core identification data for a space object
 */
export interface SpaceObjectIdentity {
  noradCatId: number;
  objectName: string;
  internationalDesignator: string; // e.g., "2023-180H"
  objectType: SpaceObjectType;
}

/**
 * Launch information
 */
export interface LaunchInfo {
  date: string; // ISO 8601 date
  site: string; // Launch site code
  siteFullName?: string; // Resolved site name
}

/**
 * Orbital characteristics
 */
export interface OrbitalCharacteristics {
  period: number; // minutes
  inclination: number; // degrees
  apogee: number; // km
  perigee: number; // km
  eccentricity?: number; // computed from apogee/perigee
  semiMajorAxis?: number; // km, computed
  orbitType: OrbitType;
  orbitCenter: OrbitCenter;
}

/**
 * Ownership and operational data
 */
export interface OwnershipInfo {
  owner: string; // Country/org code
  ownerFullName?: string; // Resolved owner name
  operationalStatus: OperationalStatus;
  operationalStatusLabel?: string; // Human-readable status
}

/**
 * Physical characteristics (when available)
 */
export interface PhysicalCharacteristics {
  rcs?: number; // Radar cross section (m²) - often restricted
  rcsSize?: "SMALL" | "MEDIUM" | "LARGE";
  mass?: number; // kg - from supplemental sources
  dimensions?: string; // from supplemental sources
}

/**
 * Decay information for reentered objects
 */
export interface DecayInfo {
  decayDate?: string; // ISO 8601 date
  isDecayed: boolean;
}

/**
 * Extended metadata from supplemental sources (UCS, operator data, etc.)
 */
export interface ExtendedMetadata {
  purpose?: string; // e.g., "Communications", "Earth Observation"
  users?: string; // e.g., "Commercial", "Government/Military"
  contractor?: string;
  operator?: string;
  expectedLifetime?: number; // years
  launchMass?: number; // kg
  dryMass?: number; // kg
  power?: number; // watts
  comments?: string;
}

/**
 * Complete space object catalog entry
 */
export interface SpaceObjectCatalogEntry {
  identity: SpaceObjectIdentity;
  launch: LaunchInfo;
  orbital: OrbitalCharacteristics;
  ownership: OwnershipInfo;
  physical?: PhysicalCharacteristics;
  decay: DecayInfo;
  extended?: ExtendedMetadata;

  // Metadata about this record
  source: string; // e.g., "celestrak", "spacetrack", "local"
  fetchedAt: Date;
  cached: boolean;
}

/**
 * Lookup options
 */
export interface CatalogLookupOptions {
  /** Include extended metadata from supplemental sources */
  includeExtended?: boolean;
  /** Use cached data if available within this TTL (ms) */
  cacheTtlMs?: number;
  /** Force refresh even if cached */
  forceRefresh?: boolean;
}

/**
 * Batch lookup result
 */
export interface CatalogBatchResult {
  entries: Map<number, SpaceObjectCatalogEntry>;
  errors: Map<number, Error>;
  fromCache: number;
  fromApi: number;
}
