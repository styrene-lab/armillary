/**
 * CelesTrak Catalog API Implementation
 *
 * Fetches space object metadata from CelesTrak's public SATCAT API.
 * No authentication required. Rate limiting should be respected.
 */

import type { SpaceObjectCatalogAPI } from "./SpaceObjectCatalogAPI";
import type {
  SpaceObjectCatalogEntry,
  CatalogLookupOptions,
  CatalogBatchResult,
  SpaceObjectType,
  OperationalStatus,
  OrbitType,
  OrbitCenter,
} from "./types";
import {
  LAUNCH_SITES,
  OWNER_CODES,
  OPERATIONAL_STATUS_LABELS,
} from "./constants";

const CELESTRAK_SATCAT_BASE = "https://celestrak.org/satcat/records.php";

// Default cache TTL: 1 hour
const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000;

// Rate limiting: max requests per minute
const MAX_REQUESTS_PER_MINUTE = 30;

interface CacheEntry {
  entry: SpaceObjectCatalogEntry;
  timestamp: number;
}

interface CelesTrakSatcatRecord {
  OBJECT_NAME: string;
  OBJECT_ID: string;
  NORAD_CAT_ID: number;
  OBJECT_TYPE: string;
  OPS_STATUS_CODE: string;
  OWNER: string;
  LAUNCH_DATE: string;
  LAUNCH_SITE: string;
  DECAY_DATE: string;
  PERIOD: number;
  INCLINATION: number;
  APOGEE: number;
  PERIGEE: number;
  RCS: number | null;
  DATA_STATUS_CODE: string;
  ORBIT_CENTER: string;
  ORBIT_TYPE: string;
}

export class CelesTrakCatalogAPI implements SpaceObjectCatalogAPI {
  private cache: Map<number, CacheEntry> = new Map();
  private cacheHits = 0;
  private cacheMisses = 0;
  private requestTimestamps: number[] = [];

  async initialize(): Promise<void> {
    // No initialization needed for CelesTrak
  }

  async getEntry(
    noradId: number,
    options?: CatalogLookupOptions,
  ): Promise<SpaceObjectCatalogEntry | null> {
    const cacheTtl = options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;

    // Check cache first
    if (!options?.forceRefresh) {
      const cached = this.cache.get(noradId);
      if (cached && Date.now() - cached.timestamp < cacheTtl) {
        this.cacheHits++;
        return { ...cached.entry, cached: true };
      }
    }

    this.cacheMisses++;

    // Rate limit check
    await this.waitForRateLimit();

    try {
      const url = `${CELESTRAK_SATCAT_BASE}?CATNR=${noradId}&FORMAT=JSON`;
      const response = await fetch(url);

      if (!response.ok) {
        if (response.status === 404) {
          return null;
        }
        throw new Error(`CelesTrak API error: ${response.status}`);
      }

      const data: CelesTrakSatcatRecord[] = await response.json();

      if (!data || data.length === 0) {
        return null;
      }

      const entry = this.transformRecord(data[0]);

      // Cache the result
      this.cache.set(noradId, {
        entry,
        timestamp: Date.now(),
      });

      return entry;
    } catch (error) {
      console.error(`[CelesTrakCatalogAPI] Error fetching ${noradId}:`, error);
      throw error;
    }
  }

  async getEntries(
    noradIds: number[],
    options?: CatalogLookupOptions,
  ): Promise<CatalogBatchResult> {
    const entries = new Map<number, SpaceObjectCatalogEntry>();
    const errors = new Map<number, Error>();
    let fromCache = 0;
    let fromApi = 0;

    // Process in batches to respect rate limits
    for (const noradId of noradIds) {
      try {
        const entry = await this.getEntry(noradId, options);
        if (entry) {
          entries.set(noradId, entry);
          if (entry.cached) {
            fromCache++;
          } else {
            fromApi++;
          }
        }
      } catch (error) {
        errors.set(noradId, error as Error);
      }
    }

    return { entries, errors, fromCache, fromApi };
  }

  async searchByName(
    namePattern: string,
    _options?: CatalogLookupOptions,
  ): Promise<SpaceObjectCatalogEntry[]> {
    await this.waitForRateLimit();

    try {
      const url = `${CELESTRAK_SATCAT_BASE}?NAME=${encodeURIComponent(namePattern)}&FORMAT=JSON`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`CelesTrak API error: ${response.status}`);
      }

      const data: CelesTrakSatcatRecord[] = await response.json();

      return data.map((record) => this.transformRecord(record));
    } catch (error) {
      console.error(
        `[CelesTrakCatalogAPI] Error searching "${namePattern}":`,
        error,
      );
      throw error;
    }
  }

  async getByLaunch(
    internationalDesignator: string,
    _options?: CatalogLookupOptions,
  ): Promise<SpaceObjectCatalogEntry[]> {
    await this.waitForRateLimit();

    try {
      // INTDES format: yyyy-nnn (without the piece letter)
      const designator = internationalDesignator.replace(/[A-Z]+$/, "");
      const url = `${CELESTRAK_SATCAT_BASE}?INTDES=${encodeURIComponent(designator)}&FORMAT=JSON`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`CelesTrak API error: ${response.status}`);
      }

      const data: CelesTrakSatcatRecord[] = await response.json();

      return data.map((record) => this.transformRecord(record));
    } catch (error) {
      console.error(
        `[CelesTrakCatalogAPI] Error fetching launch "${internationalDesignator}":`,
        error,
      );
      throw error;
    }
  }

  supportsRealTimeUpdates(): boolean {
    return false;
  }

  getCacheStats(): { hits: number; misses: number; size: number } {
    return {
      hits: this.cacheHits,
      misses: this.cacheMisses,
      size: this.cache.size,
    };
  }

  clearCache(): void {
    this.cache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  dispose(): void {
    this.clearCache();
  }

  private transformRecord(
    record: CelesTrakSatcatRecord,
  ): SpaceObjectCatalogEntry {
    const earthRadius = 6371; // km

    return {
      identity: {
        noradCatId: record.NORAD_CAT_ID,
        objectName: record.OBJECT_NAME,
        internationalDesignator: record.OBJECT_ID,
        objectType: record.OBJECT_TYPE as SpaceObjectType,
      },
      launch: {
        date: record.LAUNCH_DATE,
        site: record.LAUNCH_SITE,
        siteFullName: LAUNCH_SITES[record.LAUNCH_SITE] || record.LAUNCH_SITE,
      },
      orbital: {
        period: record.PERIOD,
        inclination: record.INCLINATION,
        apogee: record.APOGEE,
        perigee: record.PERIGEE,
        eccentricity: this.computeEccentricity(
          record.APOGEE,
          record.PERIGEE,
          earthRadius,
        ),
        semiMajorAxis: this.computeSemiMajorAxis(
          record.APOGEE,
          record.PERIGEE,
          earthRadius,
        ),
        orbitType: record.ORBIT_TYPE as OrbitType,
        orbitCenter: record.ORBIT_CENTER as OrbitCenter,
      },
      ownership: {
        owner: record.OWNER,
        ownerFullName: OWNER_CODES[record.OWNER] || record.OWNER,
        operationalStatus: (record.OPS_STATUS_CODE || "?") as OperationalStatus,
        operationalStatusLabel:
          OPERATIONAL_STATUS_LABELS[record.OPS_STATUS_CODE] || "Unknown",
      },
      physical: record.RCS
        ? {
            rcs: record.RCS,
            rcsSize: this.classifyRcs(record.RCS),
          }
        : undefined,
      decay: {
        decayDate: record.DECAY_DATE || undefined,
        isDecayed: !!record.DECAY_DATE,
      },
      source: "celestrak",
      fetchedAt: new Date(),
      cached: false,
    };
  }

  private computeEccentricity(
    apogee: number,
    perigee: number,
    earthRadius: number,
  ): number {
    const ra = apogee + earthRadius;
    const rp = perigee + earthRadius;
    return (ra - rp) / (ra + rp);
  }

  private computeSemiMajorAxis(
    apogee: number,
    perigee: number,
    earthRadius: number,
  ): number {
    const ra = apogee + earthRadius;
    const rp = perigee + earthRadius;
    return (ra + rp) / 2;
  }

  private classifyRcs(rcs: number): "SMALL" | "MEDIUM" | "LARGE" {
    if (rcs < 0.1) return "SMALL";
    if (rcs <= 1) return "MEDIUM";
    return "LARGE";
  }

  private async waitForRateLimit(): Promise<void> {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    // Clean up old timestamps
    this.requestTimestamps = this.requestTimestamps.filter(
      (t) => t > oneMinuteAgo,
    );

    if (this.requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
      // Wait until the oldest request expires
      const waitTime = this.requestTimestamps[0] - oneMinuteAgo + 100;
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }

    this.requestTimestamps.push(now);
  }
}
