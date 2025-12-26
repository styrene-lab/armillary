/**
 * Orbital Visualization - deck.gl MVP
 *
 * Uses deck.gl GlobeView for 3D globe rendering.
 * Data and time management via abstracted service interfaces.
 */

import {
  Deck,
  _GlobeView as GlobeView,
  PickingInfo,
  Layer,
} from "@deck.gl/core";
import { ScatterplotLayer, BitmapLayer, PathLayer } from "@deck.gl/layers";
import { TileLayer } from "@deck.gl/geo-layers";

// Service layer
import {
  LocalOrbitalDataAPI,
  CONSTELLATIONS,
  type OrbitalDataAPI,
  type SatellitePosition,
  type OrbitalPlane,
} from "./api";
import {
  LocalClockController,
  type ClockController,
  type ClockState,
  PLAYBACK_RATES,
} from "./clock";
import {
  CelesTrakCatalogAPI,
  type SpaceObjectCatalogAPI,
  type SpaceObjectCatalogEntry,
  OBJECT_TYPE_LABELS,
} from "./catalog";
import { getCookie, setCookie } from "./utils";
import {
  SettingsManager,
  COLOR_PRESETS,
  type ConstellationVisualSettings,
} from "./settings";

// Configuration
const COOKIE_CONSTELLATIONS = "orbital_viz_constellations";
const DEFAULT_CONSTELLATIONS = ["iridium-next", "globalstar", "orbcomm"];

// NASA GIBS tile URL (Blue Marble with shaded relief)
const GIBS_TILE_URL =
  "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default//GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg";

// Mechanicus Theme Colors
const theme = {
  greenBright: [57, 255, 20] as [number, number, number], // #39ff14
  greenMedium: [50, 205, 50] as [number, number, number], // #32cd32
  greenDim: [34, 139, 34] as [number, number, number], // #228b22
  gold: [255, 215, 0] as [number, number, number], // #ffd700
  teal: [105, 219, 124] as [number, number, number], // #69db7c
  orange: [255, 169, 77] as [number, number, number], // #ffa94d
  purple: [155, 89, 182] as [number, number, number], // #9b59b6
};

// Service instances
let orbitalAPI: OrbitalDataAPI;
let clock: ClockController;
let catalogAPI: SpaceObjectCatalogAPI;
let settingsManager: SettingsManager;

// Renderer state
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let deck: Deck<any>;
let positions: SatellitePosition[] = [];
let selectedSatellite: SatellitePosition | null = null;
let orbitPath: Array<[number, number, number]> = [];
let orbitalPlanes: OrbitalPlane[] = [];

// UI Elements
let selectedEl: HTMLElement | null;
let detailPaneEl: HTMLElement | null;
let fpsEl: HTMLElement | null;
let countEl: HTMLElement | null;
let timeEl: HTMLElement | null;
let rateEl: HTMLElement | null;

// Detail pane state
let isDetailPaneExpanded = false;
let currentCatalogEntry: SpaceObjectCatalogEntry | null = null;

// FPS tracking
let lastFrameTime = performance.now();
let frameCount = 0;
let currentFps = 0;
const FPS_SAMPLE_INTERVAL = 500;

/**
 * Split an orbit path into segments at antimeridian crossings.
 * This prevents PathLayer from drawing lines across the globe when
 * longitude jumps from +180 to -180 (or vice versa).
 */
function splitPathAtAntimeridian(
  path: Array<[number, number, number]>,
): Array<Array<[number, number, number]>> {
  if (path.length < 2) return [path];

  const segments: Array<Array<[number, number, number]>> = [];
  let currentSegment: Array<[number, number, number]> = [path[0]];

  for (let i = 1; i < path.length; i++) {
    const prevLon = path[i - 1][0];
    const currLon = path[i][0];

    // Detect antimeridian crossing: longitude jump > 180 degrees
    const lonDelta = Math.abs(currLon - prevLon);
    if (lonDelta > 180) {
      // End current segment and start a new one
      segments.push(currentSegment);
      currentSegment = [path[i]];
    } else {
      currentSegment.push(path[i]);
    }
  }

  // Add the final segment
  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  return segments;
}

// Get color for a satellite based on constellation settings
function getSatelliteColor(
  sat: SatellitePosition,
  selected: SatellitePosition | null,
): [number, number, number, number] {
  // Selected satellite is always gold
  if (selected && sat.id === selected.id) {
    return [...theme.gold, 255] as [number, number, number, number];
  }

  // Get settings for this satellite's constellation
  if (sat.constellation) {
    const settings = settingsManager.getSettings(sat.constellation);
    const opacity = Math.round(settings.opacity * 255);
    return [...settings.color, opacity] as [number, number, number, number];
  }

  // Fallback to default green
  return [...theme.greenBright, 220] as [number, number, number, number];
}

// Get size multiplier for a satellite based on constellation settings and altitude
function getSatelliteRadius(sat: SatellitePosition): number {
  const altitudeKm = sat.coordinates[2] / 1000;

  // Altitude-based scaling:
  // LEO (< 1000km): small dots
  // MEO (1000-20000km): medium dots
  // GEO/High (> 20000km): larger dots
  let altitudeMultiplier: number;
  if (altitudeKm < 1000) {
    // LEO: scale from 0.4 at 400km to 0.6 at 1000km
    altitudeMultiplier = 0.4 + (altitudeKm - 400) * (0.2 / 600);
    altitudeMultiplier = Math.max(0.4, Math.min(0.6, altitudeMultiplier));
  } else if (altitudeKm < 20000) {
    // MEO: scale from 0.6 to 1.0
    altitudeMultiplier = 0.6 + (altitudeKm - 1000) * (0.4 / 19000);
  } else {
    // GEO and above: 1.0 to 1.5
    altitudeMultiplier = 1.0 + Math.min(0.5, (altitudeKm - 20000) / 20000);
  }

  const baseRadius = 30000; // Reduced base radius
  const settingsMultiplier = sat.constellation
    ? settingsManager.getSettings(sat.constellation).sizeMultiplier
    : 1.0;

  return baseRadius * altitudeMultiplier * settingsMultiplier;
}

function createLayers(
  data: SatellitePosition[],
  selected: SatellitePosition | null,
  orbit: Array<[number, number, number]>,
  planes: OrbitalPlane[],
): Layer[] {
  const layers: Layer[] = [
    new TileLayer({
      id: "earth-tiles",
      data: GIBS_TILE_URL,
      minZoom: 0,
      maxZoom: 8,
      tileSize: 256,
      refinementStrategy: "no-overlap",
      maxCacheSize: 256,
      maxCacheByteSize: 128 * 1024 * 1024, // 128MB tile cache
      renderSubLayers: (props) => {
        const { boundingBox } = props.tile;
        return new BitmapLayer(props, {
          data: undefined,
          image: props.data,
          bounds: [
            boundingBox[0][0],
            boundingBox[0][1],
            boundingBox[1][0],
            boundingBox[1][1],
          ],
          textureParameters: {
            minFilter: "linear",
            magFilter: "linear",
          },
        });
      },
    }),
  ];

  // Add orbital planes for constellations with trails enabled
  if (planes.length > 0) {
    // Group planes by constellation and get colors
    const planeData: Array<{
      path: Array<[number, number, number]>;
      color: [number, number, number, number];
    }> = [];

    for (const plane of planes) {
      const settings = settingsManager.getSettings(plane.constellation);
      if (settings.showTrails) {
        const segments = splitPathAtAntimeridian(plane.pathPoints);
        for (const segment of segments) {
          planeData.push({
            path: segment,
            color: [
              ...settings.color,
              Math.round(settings.trailOpacity * 255),
            ] as [number, number, number, number],
          });
        }
      }
    }

    if (planeData.length > 0) {
      layers.push(
        new PathLayer({
          id: "orbital-planes",
          data: planeData,
          getPath: (d) => d.path,
          getColor: (d) => d.color,
          getWidth: 1,
          widthMinPixels: 1,
          widthMaxPixels: 2,
          billboard: true,
        }),
      );
    }
  }

  // Add satellites
  layers.push(
    new ScatterplotLayer({
      id: "satellites",
      data,
      getPosition: (d: SatellitePosition) => d.coordinates,
      getRadius: (d: SatellitePosition) => getSatelliteRadius(d),
      getFillColor: (d: SatellitePosition) => getSatelliteColor(d, selected),
      radiusMinPixels: 2,
      radiusMaxPixels: 8,
      billboard: true,
      pickable: true,
      updateTriggers: {
        getPosition: data,
        getFillColor: [selected?.id, settingsManager],
        getRadius: settingsManager,
      },
    }),
  );

  // Add selected satellite orbit path
  if (selected && orbit.length > 0) {
    const segments = splitPathAtAntimeridian(orbit);
    layers.push(
      new PathLayer({
        id: "orbit-path",
        data: segments.map((path) => ({ path })),
        getPath: (d: { path: Array<[number, number, number]> }) => d.path,
        getColor: [...theme.gold, 180],
        getWidth: 2,
        widthMinPixels: 2,
        widthMaxPixels: 4,
      }),
    );
  }

  return layers;
}

function formatTime(date: Date): string {
  return date.toISOString().replace("T", " ").substring(0, 19) + " UTC";
}

function formatRate(rate: number): string {
  if (rate === 0) return "++ PAUSED ++";
  if (rate === 1) return "1X REALTIME";
  if (rate < 0) return `${rate}X REVERSE`;
  return `${rate}X`;
}

async function handleSelection(sat: SatellitePosition | null): Promise<void> {
  selectedSatellite = sat;
  currentCatalogEntry = null;
  isDetailPaneExpanded = false;

  if (sat) {
    // Get orbital period and propagate one full orbit
    const periodMs = (orbitalAPI as LocalOrbitalDataAPI).getOrbitalPeriodMs(
      sat.id,
    );
    if (periodMs) {
      const clockState = clock.getState();
      const orbitPoints = await orbitalAPI.getOrbitPath(
        sat.id,
        clockState.simTime,
        periodMs,
        180,
      );
      orbitPath = orbitPoints.map((p) => p.coordinates);
    }

    updateSelectedPanel(sat);
    hideDetailPane();
  } else {
    orbitPath = [];
    hideSelectedPanel();
    hideDetailPane();
  }

  updateLayers();
}

function updateSelectedPanel(sat: SatellitePosition): void {
  if (!selectedEl) return;

  selectedEl.innerHTML = `
    <div class="selected-header">
      <strong>++ ${sat.name} ++</strong>
      <button id="btn-expand" class="expand-btn" title="Show details">[+]</button>
    </div>
    <div class="selected-summary">
      NORAD ID: ${sat.id}<br>
      ALT: ${(sat.coordinates[2] / 1000).toFixed(1)} KM<br>
      LAT: ${sat.coordinates[1].toFixed(2)}<br>
      LON: ${sat.coordinates[0].toFixed(2)}
    </div>
  `;
  selectedEl.style.display = "block";

  // Attach expand button handler
  document
    .getElementById("btn-expand")
    ?.addEventListener("click", toggleDetailPane);
}

function hideSelectedPanel(): void {
  if (selectedEl) {
    selectedEl.style.display = "none";
  }
}

async function toggleDetailPane(): Promise<void> {
  if (!selectedSatellite) return;

  isDetailPaneExpanded = !isDetailPaneExpanded;

  if (isDetailPaneExpanded) {
    await showDetailPane(selectedSatellite);
  } else {
    hideDetailPane();
  }
}

async function showDetailPane(sat: SatellitePosition): Promise<void> {
  if (!detailPaneEl) return;

  // Update expand button
  const expandBtn = document.getElementById("btn-expand");
  if (expandBtn) expandBtn.textContent = "[-]";

  // Show loading state
  detailPaneEl.innerHTML = `
    <div class="detail-header">
      <span>++ CATALOG DATA ++</span>
      <button id="btn-close-detail" class="close-btn">[X]</button>
    </div>
    <div class="detail-content">
      <span class="loading-text">QUERYING CATALOG...</span>
    </div>
  `;
  detailPaneEl.style.display = "block";

  // Attach close handler
  document.getElementById("btn-close-detail")?.addEventListener("click", () => {
    isDetailPaneExpanded = false;
    hideDetailPane();
  });

  // Fetch catalog data
  try {
    currentCatalogEntry = await catalogAPI.getEntry(sat.id);

    if (currentCatalogEntry) {
      renderDetailPane(currentCatalogEntry);
    } else {
      renderDetailPaneError("Object not found in catalog");
    }
  } catch (error) {
    console.error("Failed to fetch catalog entry:", error);
    renderDetailPaneError("Failed to fetch catalog data");
  }
}

function renderDetailPane(entry: SpaceObjectCatalogEntry): void {
  if (!detailPaneEl) return;

  const objectTypeLabel =
    OBJECT_TYPE_LABELS[entry.identity.objectType] || entry.identity.objectType;

  detailPaneEl.innerHTML = `
    <div class="detail-header">
      <span>++ CATALOG DATA ++</span>
      <button id="btn-close-detail" class="close-btn">[X]</button>
    </div>
    <div class="detail-content">
      <div class="detail-section">
        <div class="detail-section-title">// IDENTITY</div>
        <div class="detail-row"><span class="detail-label">NAME:</span> ${entry.identity.objectName}</div>
        <div class="detail-row"><span class="detail-label">NORAD ID:</span> ${entry.identity.noradCatId}</div>
        <div class="detail-row"><span class="detail-label">INTL DESIG:</span> ${entry.identity.internationalDesignator}</div>
        <div class="detail-row"><span class="detail-label">TYPE:</span> ${objectTypeLabel}</div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">// OWNERSHIP</div>
        <div class="detail-row"><span class="detail-label">OWNER:</span> ${entry.ownership.ownerFullName || entry.ownership.owner}</div>
        <div class="detail-row"><span class="detail-label">STATUS:</span> ${entry.ownership.operationalStatusLabel}</div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">// LAUNCH</div>
        <div class="detail-row"><span class="detail-label">DATE:</span> ${entry.launch.date || "UNKNOWN"}</div>
        <div class="detail-row"><span class="detail-label">SITE:</span> ${entry.launch.siteFullName || entry.launch.site}</div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">// ORBITAL PARAMETERS</div>
        <div class="detail-row"><span class="detail-label">PERIOD:</span> ${entry.orbital.period?.toFixed(2) || "N/A"} MIN</div>
        <div class="detail-row"><span class="detail-label">INCLINATION:</span> ${entry.orbital.inclination?.toFixed(2) || "N/A"}°</div>
        <div class="detail-row"><span class="detail-label">APOGEE:</span> ${entry.orbital.apogee?.toFixed(1) || "N/A"} KM</div>
        <div class="detail-row"><span class="detail-label">PERIGEE:</span> ${entry.orbital.perigee?.toFixed(1) || "N/A"} KM</div>
        <div class="detail-row"><span class="detail-label">ECCENTRICITY:</span> ${entry.orbital.eccentricity?.toFixed(6) || "N/A"}</div>
        <div class="detail-row"><span class="detail-label">SEMI-MAJOR AXIS:</span> ${entry.orbital.semiMajorAxis?.toFixed(1) || "N/A"} KM</div>
      </div>

      ${
        entry.decay.isDecayed
          ? `
      <div class="detail-section detail-decay">
        <div class="detail-section-title">// DECAY</div>
        <div class="detail-row"><span class="detail-label">DECAY DATE:</span> ${entry.decay.decayDate}</div>
      </div>
      `
          : ""
      }

      <div class="detail-footer">
        <span class="detail-source">SOURCE: ${entry.source.toUpperCase()}</span>
        <span class="detail-cached">${entry.cached ? "[CACHED]" : "[LIVE]"}</span>
      </div>
    </div>
  `;

  // Reattach close handler
  document.getElementById("btn-close-detail")?.addEventListener("click", () => {
    isDetailPaneExpanded = false;
    hideDetailPane();
  });
}

function renderDetailPaneError(message: string): void {
  if (!detailPaneEl) return;

  detailPaneEl.innerHTML = `
    <div class="detail-header">
      <span>++ CATALOG DATA ++</span>
      <button id="btn-close-detail" class="close-btn">[X]</button>
    </div>
    <div class="detail-content detail-error">
      <span class="error-text">!! ${message.toUpperCase()} !!</span>
    </div>
  `;

  document.getElementById("btn-close-detail")?.addEventListener("click", () => {
    isDetailPaneExpanded = false;
    hideDetailPane();
  });
}

function hideDetailPane(): void {
  if (detailPaneEl) {
    detailPaneEl.style.display = "none";
  }
  // Reset expand button
  const expandBtn = document.getElementById("btn-expand");
  if (expandBtn) expandBtn.textContent = "[+]";
}

async function updatePositions(state: ClockState): Promise<void> {
  positions = await orbitalAPI.getPositions(state.simTime);
  updateLayers();
}

async function refreshOrbitalPlanes(): Promise<void> {
  const api = orbitalAPI as LocalOrbitalDataAPI;
  const loadedConstellations = api.getLoadedConstellations();
  const time = clock.getState().simTime;

  const allPlanes: OrbitalPlane[] = [];
  for (const constellation of loadedConstellations) {
    const planes = await api.getOrbitalPlanes(constellation, time);
    allPlanes.push(...planes);
  }

  orbitalPlanes = allPlanes;
  updateLayers();
}

function updateLayers(): void {
  deck.setProps({
    layers: createLayers(
      positions,
      selectedSatellite,
      orbitPath,
      orbitalPlanes,
    ),
  });
}

function updateUI(state: ClockState): void {
  if (timeEl) {
    timeEl.textContent = formatTime(state.simTime);
  }
  if (rateEl) {
    rateEl.textContent = formatRate(state.isPaused ? 0 : state.rate);
  }
}

function measureFps(): void {
  const now = performance.now();
  frameCount++;

  if (now - lastFrameTime >= FPS_SAMPLE_INTERVAL) {
    currentFps = (frameCount * 1000) / (now - lastFrameTime);
    frameCount = 0;
    lastFrameTime = now;

    if (fpsEl) {
      fpsEl.textContent = currentFps.toFixed(1);
    }
  }
  requestAnimationFrame(measureFps);
}

function setupKeyboardControls(): void {
  document.addEventListener("keydown", (e) => {
    switch (e.key) {
      case " ":
        e.preventDefault();
        clock.toggle();
        break;
      case "ArrowUp":
        e.preventDefault();
        const currentRate = clock.getState().rate;
        const nextFaster = PLAYBACK_RATES.find((r) => r.value > currentRate);
        if (nextFaster) clock.setRate(nextFaster.value);
        break;
      case "ArrowDown":
        e.preventDefault();
        const curRate = clock.getState().rate;
        const nextSlower = [...PLAYBACK_RATES]
          .reverse()
          .find((r) => r.value < curRate);
        if (nextSlower) clock.setRate(nextSlower.value);
        break;
      case "r":
      case "R":
        clock.reset();
        break;
      case "Escape":
        handleSelection(null);
        break;
    }
  });
}

async function init(): Promise<void> {
  const container = document.getElementById("app");
  const introOverlay = document.getElementById("intro-overlay");

  countEl = document.getElementById("count");
  fpsEl = document.getElementById("fps");
  selectedEl = document.getElementById("selected");
  detailPaneEl = document.getElementById("detail-pane");
  timeEl = document.getElementById("sim-time");
  rateEl = document.getElementById("sim-rate");

  if (!container) {
    throw new Error("Container element not found");
  }

  // Get constellations: URL param > cookie > default
  const params = new URLSearchParams(window.location.search);
  const savedConstellations = getCookie(COOKIE_CONSTELLATIONS);
  let initialConstellations: string[];

  const urlConstellation = params.get("constellation");
  if (urlConstellation) {
    initialConstellations = urlConstellation.split(",");
  } else if (savedConstellations) {
    try {
      initialConstellations = JSON.parse(savedConstellations);
    } catch {
      initialConstellations = DEFAULT_CONSTELLATIONS;
    }
  } else {
    initialConstellations = DEFAULT_CONSTELLATIONS;
  }

  // Initialize services
  orbitalAPI = new LocalOrbitalDataAPI();
  clock = new LocalClockController();
  catalogAPI = new CelesTrakCatalogAPI();
  settingsManager = new SettingsManager();
  await catalogAPI.initialize();

  // Listen for settings changes to update rendering
  settingsManager.onChange(() => {
    updateLayers();
  });

  // Initialize deck.gl first (before loading data)
  deck = new Deck({
    parent: container as HTMLDivElement,
    views: new GlobeView({ resolution: 10 }),
    initialViewState: {
      longitude: 0,
      latitude: 20,
      zoom: 2.2,
    },
    controller: true,
    layers: [],
    onClick: (info: PickingInfo) => {
      if (info.object && info.layer?.id === "satellites") {
        handleSelection(info.object as SatellitePosition);
      } else {
        handleSelection(null);
      }
    },
    getTooltip: ({ object }: { object?: SatellitePosition }) => {
      if (!object) return null;
      return {
        html: `
          <strong>${object.name}</strong><br/>
          NORAD ID: ${object.id}<br/>
          ALT: ${(object.coordinates[2] / 1000).toFixed(1)} KM
        `,
        style: {
          backgroundColor: "rgba(10, 10, 10, 0.95)",
          color: "#39ff14",
          padding: "8px 12px",
          borderRadius: "2px",
          fontSize: "14px",
          fontFamily: "VT323, monospace",
          textTransform: "uppercase",
          letterSpacing: "1px",
          border: "1px solid #1a5c1a",
        },
      };
    },
  });

  // Set up side panel (after loading, we'll render the list)
  // Panel toggle is set up immediately, list content after data loads

  // Get loading UI elements
  const loadingConstellationEl = document.getElementById(
    "loading-constellation",
  );
  const loadingProgressBar = document.getElementById("loading-progress-bar");
  const loadingStatusEl = document.getElementById("loading-status");

  // Load initial constellation data with progress updates
  try {
    const totalConstellations = initialConstellations.length;

    for (let i = 0; i < initialConstellations.length; i++) {
      const constellation = initialConstellations[i];
      const progress = ((i + 0.5) / totalConstellations) * 100;

      // Update loading UI
      if (loadingConstellationEl) {
        loadingConstellationEl.textContent = constellation.toUpperCase();
      }
      if (loadingProgressBar) {
        loadingProgressBar.style.width = `${progress}%`;
      }
      if (loadingStatusEl) {
        loadingStatusEl.textContent = `FETCHING TLE DATA... (${i + 1}/${totalConstellations})`;
      }

      await (orbitalAPI as LocalOrbitalDataAPI).addConstellation(constellation);
      updateConstellationList();

      // Update progress after load
      const completeProgress = ((i + 1) / totalConstellations) * 100;
      if (loadingProgressBar) {
        loadingProgressBar.style.width = `${completeProgress}%`;
      }
    }

    // Final status
    if (loadingStatusEl) {
      loadingStatusEl.textContent = "COMPLETE";
    }

    // Save selection to cookie
    saveConstellationState();

    // Set up side panel now that data is loaded
    setupSidePanel();

    // Brief pause to show complete state, then trigger reveal animation
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Trigger intro animation then hide overlay
    if (introOverlay) {
      introOverlay.classList.add("reveal");
      setTimeout(() => {
        introOverlay.style.display = "none";
      }, 1200);
    }

    updateConstellationLabel();
    updateObjectCount();

    console.log(
      `Loaded ${(orbitalAPI as LocalOrbitalDataAPI).getTotalCount()} satellites from ${initialConstellations.join(", ")}`,
    );
  } catch (error) {
    console.error("Failed to load TLE data:", error);
    if (loadingStatusEl) {
      loadingStatusEl.textContent = "!! LOAD FAILED !!";
    }
    if (loadingConstellationEl) {
      loadingConstellationEl.style.color = "#ff6b6b";
    }
    // Still hide overlay after error
    setTimeout(() => {
      if (introOverlay) {
        introOverlay.style.display = "none";
      }
    }, 2000);
    return;
  }

  // Set up clock tick handler
  let lastPositionUpdate = 0;
  const POSITION_UPDATE_INTERVAL = 100; // Update positions every 100ms of sim time change

  clock.onTick(async (state) => {
    updateUI(state);

    // Throttle position updates
    const simTimeDelta = Math.abs(state.simTime.getTime() - lastPositionUpdate);
    if (simTimeDelta > POSITION_UPDATE_INTERVAL) {
      await updatePositions(state);
      lastPositionUpdate = state.simTime.getTime();
    }
  });

  clock.onStateChange((state) => {
    updateUI(state);
  });

  // Initial position fetch and orbital planes
  const initialState = clock.getState();
  await updatePositions(initialState);
  await refreshOrbitalPlanes();
  updateUI(initialState);

  // Set up controls
  setupKeyboardControls();
  setupUIControls();

  // Start FPS counter and clock
  requestAnimationFrame(measureFps);
  clock.start();
}

function setupUIControls(): void {
  document
    .getElementById("btn-play")
    ?.addEventListener("click", () => clock.play());
  document
    .getElementById("btn-pause")
    ?.addEventListener("click", () => clock.pause());
  document
    .getElementById("btn-reset")
    ?.addEventListener("click", () => clock.reset());
  document.getElementById("btn-slower")?.addEventListener("click", () => {
    const rate = clock.getState().rate;
    const slower = [...PLAYBACK_RATES].reverse().find((r) => r.value < rate);
    if (slower) clock.setRate(slower.value);
  });
  document.getElementById("btn-faster")?.addEventListener("click", () => {
    const rate = clock.getState().rate;
    const faster = PLAYBACK_RATES.find((r) => r.value > rate);
    if (faster) clock.setRate(faster.value);
  });
}

function setupSidePanel(): void {
  const sidePanel = document.getElementById("side-panel");
  const toggleBtn = document.getElementById("side-panel-toggle");
  const listContainer = document.getElementById("constellation-list");

  if (!sidePanel || !toggleBtn || !listContainer) return;

  // Set up panel toggle
  toggleBtn.addEventListener("click", () => {
    const isCollapsed = sidePanel.classList.toggle("collapsed");
    toggleBtn.textContent = isCollapsed ? ">" : "<";
  });

  // Build constellation list
  renderConstellationList(listContainer);
}

function renderConstellationList(container: HTMLElement): void {
  const api = orbitalAPI as LocalOrbitalDataAPI;

  const itemsHtml = CONSTELLATIONS.map((c) => {
    const isLoaded = api.isConstellationLoaded(c.id);
    const count = api.getConstellationCount(c.id);
    const settings = settingsManager.getSettings(c.id);

    return `
      <div class="constellation-item ${isLoaded ? "active" : ""}" data-constellation="${c.id}">
        <div class="constellation-header">
          <div class="constellation-toggle" data-action="toggle" title="Toggle visibility"></div>
          <span class="constellation-name" data-action="toggle">${c.name}</span>
          <span class="constellation-count">${isLoaded ? count : ""}</span>
          <button class="constellation-settings-btn" data-action="settings" title="Settings">[+]</button>
        </div>
        <div class="constellation-settings" id="settings-${c.id}">
          ${renderSettingsPanel(c.id, settings)}
        </div>
      </div>
    `;
  }).join("");

  container.innerHTML = itemsHtml;

  // Attach event handlers
  container.querySelectorAll(".constellation-item").forEach((item) => {
    const el = item as HTMLElement;
    const constellationId = el.dataset.constellation;
    if (!constellationId) return;

    // Toggle button and name click
    el.querySelectorAll("[data-action='toggle']").forEach((toggleEl) => {
      toggleEl.addEventListener("click", () => {
        toggleConstellation(constellationId);
      });
    });

    // Settings button click
    el.querySelector("[data-action='settings']")?.addEventListener(
      "click",
      (e) => {
        e.stopPropagation();
        toggleSettingsPanel(constellationId);
      },
    );
  });

  // Attach settings control handlers
  attachSettingsHandlers(container);
}

function renderSettingsPanel(
  _constellationId: string,
  settings: ConstellationVisualSettings,
): string {
  const colorSwatches = COLOR_PRESETS.map((preset) => {
    const isSelected =
      settings.color[0] === preset.color[0] &&
      settings.color[1] === preset.color[1] &&
      settings.color[2] === preset.color[2];
    return `
      <div
        class="color-swatch ${isSelected ? "selected" : ""}"
        data-color="${preset.color.join(",")}"
        data-setting="color"
        style="background-color: rgb(${preset.color.join(",")})"
        title="${preset.name}"
      ></div>
    `;
  }).join("");

  return `
    <div class="settings-row">
      <span class="settings-label">Color</span>
      <div class="color-picker">${colorSwatches}</div>
    </div>
    <div class="settings-row">
      <span class="settings-label">ORBITAL PLANE</span>
      <div class="toggle-switch ${settings.showTrails ? "on" : ""}" data-setting="trails"></div>
    </div>
    <div class="settings-row">
      <span class="settings-label">Size</span>
      <input
        type="range"
        class="settings-slider"
        min="0.5"
        max="3"
        step="0.25"
        value="${settings.sizeMultiplier}"
        data-setting="size"
      />
    </div>
    <div class="settings-row">
      <span class="settings-label">Opacity</span>
      <input
        type="range"
        class="settings-slider"
        min="0.2"
        max="1"
        step="0.1"
        value="${settings.opacity}"
        data-setting="opacity"
      />
    </div>
  `;
}

function attachSettingsHandlers(container: HTMLElement): void {
  // Color swatches
  container.querySelectorAll(".color-swatch").forEach((swatch) => {
    swatch.addEventListener("click", (e) => {
      const el = e.currentTarget as HTMLElement;
      const item = el.closest(".constellation-item") as HTMLElement;
      const constellationId = item?.dataset.constellation;
      const colorStr = el.dataset.color;

      if (constellationId && colorStr) {
        const color = colorStr.split(",").map(Number) as [
          number,
          number,
          number,
        ];
        settingsManager.setColor(constellationId, color);

        // Update UI
        item.querySelectorAll(".color-swatch").forEach((s) => {
          s.classList.remove("selected");
        });
        el.classList.add("selected");
      }
    });
  });

  // Trail toggles
  container.querySelectorAll("[data-setting='trails']").forEach((toggle) => {
    toggle.addEventListener("click", async (e) => {
      const el = e.currentTarget as HTMLElement;
      const item = el.closest(".constellation-item") as HTMLElement;
      const constellationId = item?.dataset.constellation;

      if (constellationId) {
        const isOn = settingsManager.toggleTrails(constellationId);
        el.classList.toggle("on", isOn);
        // Refresh orbital planes to show/hide this constellation's planes
        await refreshOrbitalPlanes();
      }
    });
  });

  // Size sliders
  container.querySelectorAll("[data-setting='size']").forEach((slider) => {
    slider.addEventListener("input", (e) => {
      const el = e.currentTarget as HTMLInputElement;
      const item = el.closest(".constellation-item") as HTMLElement;
      const constellationId = item?.dataset.constellation;

      if (constellationId) {
        settingsManager.setSizeMultiplier(
          constellationId,
          parseFloat(el.value),
        );
      }
    });
  });

  // Opacity sliders
  container.querySelectorAll("[data-setting='opacity']").forEach((slider) => {
    slider.addEventListener("input", (e) => {
      const el = e.currentTarget as HTMLInputElement;
      const item = el.closest(".constellation-item") as HTMLElement;
      const constellationId = item?.dataset.constellation;

      if (constellationId) {
        settingsManager.setOpacity(constellationId, parseFloat(el.value));
      }
    });
  });
}

function toggleSettingsPanel(constellationId: string): void {
  const settingsPanel = document.getElementById(`settings-${constellationId}`);
  const item = settingsPanel?.closest(".constellation-item");
  const btn = item?.querySelector(".constellation-settings-btn");

  if (settingsPanel) {
    const isExpanded = settingsPanel.classList.toggle("expanded");
    if (btn) {
      btn.textContent = isExpanded ? "[-]" : "[+]";
    }
  }
}

function updateConstellationList(): void {
  const container = document.getElementById("constellation-list");
  if (container) {
    renderConstellationList(container);
  }
}

async function toggleConstellation(constellationId: string): Promise<void> {
  const api = orbitalAPI as LocalOrbitalDataAPI;
  const item = document.querySelector(
    `.constellation-item[data-constellation="${constellationId}"]`,
  ) as HTMLElement;

  // Add loading state
  if (item) {
    item.classList.add("loading");
  }

  try {
    const result = await api.toggleConstellation(constellationId);

    console.log(
      `${result.loaded ? "Added" : "Removed"} ${constellationId}: ${result.count} satellites`,
    );

    // Update UI - re-render the list to reflect new state
    updateConstellationList();
    updateConstellationLabel();
    updateObjectCount();
    saveConstellationState();

    // Refresh positions and orbital planes
    const clockState = clock.getState();
    await updatePositions(clockState);
    await refreshOrbitalPlanes();
  } catch (error) {
    console.error(`Failed to toggle ${constellationId}:`, error);
    // Remove loading state on error
    if (item) {
      item.classList.remove("loading");
    }
  }
}

function updateConstellationLabel(): void {
  const constellationEl = document.getElementById("constellation");
  if (!constellationEl) return;

  const api = orbitalAPI as LocalOrbitalDataAPI;
  const loaded = api.getLoadedConstellations();

  if (loaded.length === 0) {
    constellationEl.textContent = "No constellations loaded";
  } else if (loaded.length === 1) {
    constellationEl.textContent = `${loaded[0].toUpperCase()} constellation`;
  } else {
    constellationEl.textContent = `${loaded.length} constellations`;
  }
}

function updateObjectCount(): void {
  if (!countEl) return;
  const api = orbitalAPI as LocalOrbitalDataAPI;
  countEl.textContent = api.getTotalCount().toString();
}

function saveConstellationState(): void {
  const api = orbitalAPI as LocalOrbitalDataAPI;
  const loaded = api.getLoadedConstellations();
  setCookie(COOKIE_CONSTELLATIONS, JSON.stringify(loaded));
}

// Start application
init().catch(console.error);
