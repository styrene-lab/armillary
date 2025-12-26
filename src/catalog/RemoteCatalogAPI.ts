/**
 * Remote Catalog API Implementation (Stub)
 *
 * Future implementation that will fetch from a centralized orbital service.
 * This stub defines the expected interface for when the backend is available.
 */

import type {
  SpaceObjectCatalogAPI,
  CatalogUpdateCallback,
  Unsubscribe,
} from "./SpaceObjectCatalogAPI";
import type {
  SpaceObjectCatalogEntry,
  CatalogLookupOptions,
  CatalogBatchResult,
} from "./types";

export interface RemoteCatalogOptions {
  baseUrl: string;
  wsUrl?: string;
  authToken?: string;
}

export class RemoteCatalogAPI implements SpaceObjectCatalogAPI {
  private options: RemoteCatalogOptions;
  private subscribers: Map<number, Set<CatalogUpdateCallback>> = new Map();
  // private ws: WebSocket | null = null;

  constructor(options: RemoteCatalogOptions) {
    this.options = options;
  }

  getBaseUrl(): string {
    return this.options.baseUrl;
  }

  async initialize(): Promise<void> {
    // TODO: Connect to backend, authenticate if needed
    // TODO: Establish WebSocket connection for real-time updates
    console.log("[RemoteCatalogAPI] initialize (stub)");
  }

  async getEntry(
    noradId: number,
    _options?: CatalogLookupOptions
  ): Promise<SpaceObjectCatalogEntry | null> {
    // TODO: Implement
    // const response = await fetch(
    //   `${this.options.baseUrl}/v1/catalog/${noradId}`,
    //   { headers: this.getHeaders() }
    // );
    // return response.json();
    console.log("[RemoteCatalogAPI] getEntry (stub):", noradId);
    return null;
  }

  async getEntries(
    noradIds: number[],
    _options?: CatalogLookupOptions
  ): Promise<CatalogBatchResult> {
    // TODO: Implement batch endpoint
    // const response = await fetch(
    //   `${this.options.baseUrl}/v1/catalog/batch`,
    //   {
    //     method: 'POST',
    //     headers: this.getHeaders(),
    //     body: JSON.stringify({ noradIds }),
    //   }
    // );
    console.log("[RemoteCatalogAPI] getEntries (stub):", noradIds.length);
    return {
      entries: new Map(),
      errors: new Map(),
      fromCache: 0,
      fromApi: 0,
    };
  }

  async searchByName(
    namePattern: string,
    _options?: CatalogLookupOptions
  ): Promise<SpaceObjectCatalogEntry[]> {
    // TODO: Implement
    // const response = await fetch(
    //   `${this.options.baseUrl}/v1/catalog/search?name=${encodeURIComponent(namePattern)}`,
    //   { headers: this.getHeaders() }
    // );
    console.log("[RemoteCatalogAPI] searchByName (stub):", namePattern);
    return [];
  }

  async getByLaunch(
    internationalDesignator: string,
    _options?: CatalogLookupOptions
  ): Promise<SpaceObjectCatalogEntry[]> {
    // TODO: Implement
    // const response = await fetch(
    //   `${this.options.baseUrl}/v1/catalog/launch/${encodeURIComponent(internationalDesignator)}`,
    //   { headers: this.getHeaders() }
    // );
    console.log("[RemoteCatalogAPI] getByLaunch (stub):", internationalDesignator);
    return [];
  }

  subscribe(noradIds: number[], callback: CatalogUpdateCallback): Unsubscribe {
    // TODO: Subscribe via WebSocket
    // Send subscription message: { type: 'subscribe', noradIds }
    // On message: parse and call callback
    for (const id of noradIds) {
      if (!this.subscribers.has(id)) {
        this.subscribers.set(id, new Set());
      }
      this.subscribers.get(id)!.add(callback);
    }

    console.log("[RemoteCatalogAPI] subscribe (stub):", noradIds);

    return () => {
      for (const id of noradIds) {
        this.subscribers.get(id)?.delete(callback);
      }
      console.log("[RemoteCatalogAPI] unsubscribe (stub):", noradIds);
    };
  }

  supportsRealTimeUpdates(): boolean {
    // Will return true once WebSocket is implemented
    return false;
  }

  getCacheStats(): { hits: number; misses: number; size: number } {
    // Remote service handles caching
    return { hits: 0, misses: 0, size: 0 };
  }

  clearCache(): void {
    // Send cache clear request to server if needed
    console.log("[RemoteCatalogAPI] clearCache (stub)");
  }

  dispose(): void {
    // this.ws?.close();
    this.subscribers.clear();
    console.log("[RemoteCatalogAPI] dispose (stub)");
  }

  // private getHeaders(): Record<string, string> {
  //   const headers: Record<string, string> = {
  //     'Content-Type': 'application/json',
  //   };
  //   if (this.options.authToken) {
  //     headers['Authorization'] = `Bearer ${this.options.authToken}`;
  //   }
  //   return headers;
  // }
}
