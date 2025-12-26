/**
 * Settings Manager
 *
 * Manages per-constellation visual settings with persistence.
 */

import {
  ConstellationVisualSettings,
  ConstellationSettingsMap,
  RGBColor,
  createDefaultSettings,
} from "./types";
import { CONSTELLATIONS } from "../api";

const STORAGE_KEY = "orbital_viz_constellation_settings";

export type SettingsChangeCallback = (
  constellationId: string,
  settings: ConstellationVisualSettings,
) => void;

export class SettingsManager {
  private settings: ConstellationSettingsMap = new Map();
  private changeCallbacks: Set<SettingsChangeCallback> = new Set();

  constructor() {
    this.initializeDefaults();
    this.loadFromStorage();
  }

  /**
   * Initialize default settings for all known constellations
   */
  private initializeDefaults(): void {
    CONSTELLATIONS.forEach((c, index) => {
      this.settings.set(c.id, createDefaultSettings(c.id, index));
    });
  }

  /**
   * Load settings from localStorage
   */
  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Record<
          string,
          ConstellationVisualSettings
        >;
        for (const [id, settings] of Object.entries(parsed)) {
          if (this.settings.has(id)) {
            // Merge with defaults to handle missing fields from older versions
            const defaults = this.settings.get(id)!;
            this.settings.set(id, { ...defaults, ...settings });
          }
        }
      }
    } catch (error) {
      console.warn("[SettingsManager] Failed to load settings:", error);
    }
  }

  /**
   * Save settings to localStorage
   */
  private saveToStorage(): void {
    try {
      const obj: Record<string, ConstellationVisualSettings> = {};
      for (const [id, settings] of this.settings) {
        obj[id] = settings;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
    } catch (error) {
      console.warn("[SettingsManager] Failed to save settings:", error);
    }
  }

  /**
   * Get settings for a constellation
   */
  get(constellationId: string): ConstellationVisualSettings | undefined {
    return this.settings.get(constellationId);
  }

  /**
   * Get all settings
   */
  getAll(): ConstellationSettingsMap {
    return new Map(this.settings);
  }

  /**
   * Get only enabled constellations
   */
  getEnabled(): ConstellationVisualSettings[] {
    return Array.from(this.settings.values()).filter((s) => s.enabled);
  }

  /**
   * Update settings for a constellation
   */
  update(
    constellationId: string,
    updates: Partial<ConstellationVisualSettings>,
  ): void {
    const current = this.settings.get(constellationId);
    if (!current) return;

    const updated = { ...current, ...updates };
    this.settings.set(constellationId, updated);
    this.saveToStorage();
    this.notifyChange(constellationId, updated);
  }

  /**
   * Toggle enabled state for a constellation
   */
  toggleEnabled(constellationId: string): boolean {
    const current = this.settings.get(constellationId);
    if (!current) return false;

    const newEnabled = !current.enabled;
    this.update(constellationId, { enabled: newEnabled });
    return newEnabled;
  }

  /**
   * Set color for a constellation
   */
  setColor(constellationId: string, color: RGBColor): void {
    this.update(constellationId, { color });
  }

  /**
   * Toggle trails for a constellation
   */
  toggleTrails(constellationId: string): boolean {
    const current = this.settings.get(constellationId);
    if (!current) return false;

    const newShowTrails = !current.showTrails;
    this.update(constellationId, { showTrails: newShowTrails });
    return newShowTrails;
  }

  /**
   * Set size multiplier for a constellation
   */
  setSizeMultiplier(constellationId: string, sizeMultiplier: number): void {
    this.update(constellationId, { sizeMultiplier });
  }

  /**
   * Set opacity for a constellation
   */
  setOpacity(constellationId: string, opacity: number): void {
    this.update(constellationId, { opacity });
  }

  /**
   * Alias for get() - retrieve settings for a constellation
   */
  getSettings(constellationId: string): ConstellationVisualSettings {
    return (
      this.settings.get(constellationId) ??
      createDefaultSettings(constellationId, 0)
    );
  }

  /**
   * Subscribe to settings changes
   */
  onChange(callback: SettingsChangeCallback): () => void {
    this.changeCallbacks.add(callback);
    return () => {
      this.changeCallbacks.delete(callback);
    };
  }

  private notifyChange(
    constellationId: string,
    settings: ConstellationVisualSettings,
  ): void {
    for (const callback of this.changeCallbacks) {
      callback(constellationId, settings);
    }
  }

  /**
   * Reset all settings to defaults
   */
  resetAll(): void {
    this.initializeDefaults();
    this.saveToStorage();
    for (const [id, settings] of this.settings) {
      this.notifyChange(id, settings);
    }
  }

  /**
   * Reset a single constellation to defaults
   */
  reset(constellationId: string): void {
    const index = CONSTELLATIONS.findIndex((c) => c.id === constellationId);
    if (index >= 0) {
      const defaults = createDefaultSettings(constellationId, index);
      this.settings.set(constellationId, defaults);
      this.saveToStorage();
      this.notifyChange(constellationId, defaults);
    }
  }
}
