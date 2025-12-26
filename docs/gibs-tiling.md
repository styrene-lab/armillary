# NASA GIBS Tiling Implementation

## Overview

Replace the static 2048x1024 Blue Marble texture with NASA GIBS (Global Imagery Browse Services) tiled imagery for dynamic level-of-detail loading.

## NASA GIBS

[NASA GIBS](https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api) provides free, high-resolution Earth imagery via standard WMTS tile services.

### Key Benefits

- Dynamic tile loading based on zoom level
- High resolution at close zoom (500m/pixel)
- Free, no API key required
- Multiple imagery options (Blue Marble, VIIRS, etc.)

## Tile URL Format

### EPSG:3857 (Web Mercator) - For MapView

```
https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{Layer}/default/{Time}/{TileMatrixSet}/{z}/{y}/{x}.{format}
```

### EPSG:4326 (Geographic) - For GlobeView

```
https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/{Layer}/default/{Time}/{TileMatrixSet}/{z}/{y}/{x}.{format}
```

## Available Layers

| Layer Identifier | Description | Max Zoom |
|-----------------|-------------|----------|
| `BlueMarble_ShadedRelief_Bathymetry` | Blue Marble with terrain shading | 8 |
| `BlueMarble_NextGeneration` | Classic Blue Marble | 8 |
| `VIIRS_CityLights_2012` | Earth at Night (city lights) | 8 |
| `VIIRS_SNPP_CorrectedReflectance_TrueColor` | Daily true color (requires date) | 9 |

## TileMatrixSet Values

- Geographic (EPSG:4326): `250m`, `500m`, `1km`, `2km`
- Web Mercator (EPSG:3857): `GoogleMapsCompatible_Level{N}`

## Implementation with deck.gl

### GlobeView Considerations

deck.gl's `TileLayer` primarily supports Web Mercator (EPSG:3857). For GlobeView with EPSG:4326:

1. **Option A**: Use EPSG:3857 tiles - deck.gl reprojects automatically
2. **Option B**: Use `BitmapLayer` with higher-res static image as fallback

### TileLayer Configuration

```typescript
import { TileLayer } from "@deck.gl/geo-layers";
import { BitmapLayer } from "@deck.gl/layers";

new TileLayer({
  id: "earth-tiles",
  data: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default//GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg",
  minZoom: 0,
  maxZoom: 8,
  tileSize: 256,
  renderSubLayers: (props) => {
    const { boundingBox } = props.tile;
    return new BitmapLayer(props, {
      data: null,
      image: props.data,
      bounds: [
        boundingBox[0][0],
        boundingBox[0][1],
        boundingBox[1][0],
        boundingBox[1][1],
      ],
    });
  },
});
```

## Subdomain Load Balancing

GIBS supports subdomains for parallel tile loading:

```
https://gibs-{a|b|c}.earthdata.nasa.gov/...
```

## References

- [GIBS Access Basics](https://nasa-gibs.github.io/gibs-api-docs/access-basics/)
- [GIBS Available Visualizations](https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/)
- [NASA Worldview](https://worldview.earthdata.nasa.gov/) - Interactive viewer using GIBS
- [GIBS Web Examples](https://github.com/nasa-gibs/gibs-web-examples)
