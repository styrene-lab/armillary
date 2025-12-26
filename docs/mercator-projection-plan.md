# Mercator Projection View - Future Implementation

## Overview

Add a toggleable 2D Mercator map view as an alternative to the current 3D GlobeView.

## Implementation

### View Toggle

- Add Globe/Map toggle button to UI (top bar or side panel)
- Swap `views` prop on Deck instance between `GlobeView` and `MapView`
- Persist preference in localStorage

### MapView Configuration

```typescript
import { MapView } from "@deck.gl/core";

new MapView({
  id: "map",
  controller: true,
  // Supports pitch/bearing unlike GlobeView
})
```

### Basemap Options

Free tile providers:
- **Carto** - Dark matter theme fits aesthetic
- **Stadia Maps** - Alidade Smooth Dark
- **OpenStreetMap** - Basic, may need styling

Integration via `TileLayer` or `react-map-gl` / `maplibre-gl`.

### Considerations

- Antimeridian crossing: satellites wrapping ±180° longitude need handling
- Orbit paths: great circles become curves on Mercator projection
- Altitude: less intuitive on flat map (no curved Earth for context)
- Polar regions: Mercator distortion at high latitudes

### Effort Estimate

Moderate - basic toggle with free basemap.

## Status

Planned for future implementation.
