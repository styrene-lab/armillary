/**
 * Constellation Visual Settings Types
 *
 * Defines per-constellation visual customization options.
 */

/**
 * RGB color as tuple
 */
export type RGBColor = [number, number, number];

/**
 * Satellite point rendering style
 */
export type PointStyle = "circle" | "diamond" | "square" | "triangle";

/**
 * Visual settings for a single constellation
 */
export interface ConstellationVisualSettings {
  /** Unique constellation ID */
  constellationId: string;

  /** Whether this constellation is currently visible */
  enabled: boolean;

  /** Primary color for satellite points */
  color: RGBColor;

  /** Point opacity (0-1) */
  opacity: number;

  /** Point size multiplier (1 = default) */
  sizeMultiplier: number;

  /** Point rendering style */
  pointStyle: PointStyle;

  /** Show persistent orbital trails for all satellites in this constellation */
  showTrails: boolean;

  /** Trail color (defaults to primary color if not set) */
  trailColor?: RGBColor;

  /** Trail opacity (0-1) */
  trailOpacity: number;

  /** Trail duration in minutes (how much of the orbit to show) */
  trailDurationMinutes: number;
}

/**
 * Default visual settings factory
 */
export function createDefaultSettings(
  constellationId: string,
  colorIndex: number = 0,
): ConstellationVisualSettings {
  // Predefined color palette for constellations - Mechanicus aesthetic
  const PALETTE: RGBColor[] = [
    [57, 255, 20], // Phosphor green (Starlink)
    [205, 149, 67], // Brass (Iridium)
    [100, 180, 255], // Plasma blue (Iridium Next)
    [183, 65, 51], // Mars red (OneWeb)
    [255, 200, 50], // Hazmat yellow (Globalstar)
    [140, 140, 150], // Iron grey (Orbcomm)
  ];

  const color = PALETTE[colorIndex % PALETTE.length];

  return {
    constellationId,
    enabled: false,
    color,
    opacity: 0.9,
    sizeMultiplier: 1.0,
    pointStyle: "circle",
    showTrails: false,
    trailOpacity: 0.4,
    trailDurationMinutes: 30,
  };
}

/**
 * Preset color options for the UI - Mechanicus/40K aesthetic
 */
export const COLOR_PRESETS: { name: string; color: RGBColor }[] = [
  { name: "PHOSPHOR", color: [57, 255, 20] }, // Mechanicus screen green
  { name: "MARS RED", color: [183, 65, 51] }, // Martian oxide
  { name: "BRASS", color: [205, 149, 67] }, // Mechanicum brass
  { name: "COPPER", color: [184, 115, 51] }, // Aged copper
  { name: "SPIRIT", color: [180, 210, 230] }, // Machine spirit blue-white
  { name: "HAZMAT", color: [255, 200, 50] }, // Warning yellow
  { name: "WARP", color: [120, 70, 150] }, // Dim warp purple
  { name: "IRON", color: [140, 140, 150] }, // Cold iron grey
  { name: "PLASMA", color: [100, 180, 255] }, // Plasma coil blue
  { name: "RUST", color: [150, 80, 50] }, // Corroded rust
];

/**
 * All constellation settings keyed by constellation ID
 */
export type ConstellationSettingsMap = Map<string, ConstellationVisualSettings>;
