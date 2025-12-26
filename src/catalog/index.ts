/**
 * Space Object Catalog Module
 *
 * Provides access to detailed metadata about cataloged space objects.
 */

// Types
export type {
  SpaceObjectType,
  OperationalStatus,
  OrbitType,
  OrbitCenter,
  SpaceObjectIdentity,
  LaunchInfo,
  OrbitalCharacteristics,
  OwnershipInfo,
  PhysicalCharacteristics,
  DecayInfo,
  ExtendedMetadata,
  SpaceObjectCatalogEntry,
  CatalogLookupOptions,
  CatalogBatchResult,
} from "./types";

// Interface
export type {
  SpaceObjectCatalogAPI,
  CatalogUpdateCallback,
  Unsubscribe,
} from "./SpaceObjectCatalogAPI";

// Implementations
export { CelesTrakCatalogAPI } from "./CelesTrakCatalogAPI";
export { RemoteCatalogAPI, type RemoteCatalogOptions } from "./RemoteCatalogAPI";

// Constants
export {
  LAUNCH_SITES,
  OWNER_CODES,
  OPERATIONAL_STATUS_LABELS,
  OBJECT_TYPE_LABELS,
  ORBIT_TYPE_LABELS,
  ORBIT_CENTER_LABELS,
} from "./constants";
