/**
 * Space Object Catalog API Interface
 *
 * Defines the contract for retrieving detailed metadata about space objects.
 * Implementations may fetch from CelesTrak, Space-Track, local cache, or
 * a future centralized orbital service.
 */

import type {
  SpaceObjectCatalogEntry,
  CatalogLookupOptions,
  CatalogBatchResult,
} from "./types";

/**
 * Callback for catalog entry updates (for real-time/streaming sources)
 */
export type CatalogUpdateCallback = (entry: SpaceObjectCatalogEntry) => void;

/**
 * Unsubscribe function returned by subscribe methods
 */
export type Unsubscribe = () => void;

/**
 * Space Object Catalog API
 *
 * Provides access to detailed metadata about cataloged space objects.
 * This is separate from OrbitalDataAPI which handles position/propagation.
 */
export interface SpaceObjectCatalogAPI {
  /**
   * Initialize the catalog service
   * May involve authentication, cache warming, etc.
   */
  initialize(): Promise<void>;

  /**
   * Look up a single space object by NORAD catalog ID
   *
   * @param noradId - The NORAD catalog number
   * @param options - Lookup options (caching, extended data, etc.)
   * @returns The catalog entry, or null if not found
   */
  getEntry(
    noradId: number,
    options?: CatalogLookupOptions
  ): Promise<SpaceObjectCatalogEntry | null>;

  /**
   * Look up multiple space objects by NORAD catalog IDs
   *
   * @param noradIds - Array of NORAD catalog numbers
   * @param options - Lookup options
   * @returns Batch result with entries and any errors
   */
  getEntries(
    noradIds: number[],
    options?: CatalogLookupOptions
  ): Promise<CatalogBatchResult>;

  /**
   * Search for space objects by name pattern
   *
   * @param namePattern - Partial name to search for
   * @param options - Lookup options
   * @returns Matching catalog entries
   */
  searchByName(
    namePattern: string,
    options?: CatalogLookupOptions
  ): Promise<SpaceObjectCatalogEntry[]>;

  /**
   * Get all objects from a specific launch
   *
   * @param internationalDesignator - Launch designator (e.g., "2023-180")
   * @param options - Lookup options
   * @returns All objects from that launch
   */
  getByLaunch(
    internationalDesignator: string,
    options?: CatalogLookupOptions
  ): Promise<SpaceObjectCatalogEntry[]>;

  /**
   * Subscribe to updates for specific objects (for real-time sources)
   * Useful when connected to a backend that pushes catalog updates
   *
   * @param noradIds - Objects to watch
   * @param callback - Called when entry data changes
   * @returns Unsubscribe function
   */
  subscribe?(noradIds: number[], callback: CatalogUpdateCallback): Unsubscribe;

  /**
   * Check if the service supports real-time updates
   */
  supportsRealTimeUpdates(): boolean;

  /**
   * Get cache statistics
   */
  getCacheStats(): { hits: number; misses: number; size: number };

  /**
   * Clear the local cache
   */
  clearCache(): void;

  /**
   * Clean up resources
   */
  dispose(): void;
}
