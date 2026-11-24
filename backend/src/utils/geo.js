/**
 * src/utils/geo.js
 *
 * Geospatial utilities including pure JavaScript point-in-polygon verification
 * for GeoJSON polygons and multipolygons without external C/PostGIS dependencies.
 */

/**
 * Standard ray-casting algorithm to test if a point is within a 2D polygon ring.
 *
 * @param {[number, number]} point - [longitude, latitude]
 * @param {Array<[number, number]>} ring - Array of [lon, lat] vertices
 * @returns {boolean}
 */
export function pointInPolygonRing(point, ring) {
  const x = point[0];
  const y = point[1];
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Checks whether a given [longitude, latitude] point is inside GeoJSON geometry.
 * Supports Polygon and MultiPolygon geometries.
 *
 * @param {[number, number]} point - [longitude, latitude]
 * @param {object} geojson - GeoJSON geometry or feature
 * @returns {boolean}
 */
export function isPointInGeoJSON(point, geojson) {
  if (!geojson) return true;

  const geometry = geojson.type === 'Feature' ? geojson.geometry : geojson;
  if (!geometry || !geometry.type || !geometry.coordinates) return true;

  if (geometry.type === 'Polygon') {
    // Exterior ring is coordinates[0]
    const exterior = geometry.coordinates[0];
    if (!pointInPolygonRing(point, exterior)) {
      return false;
    }
    // Check interior holes if any
    for (let k = 1; k < geometry.coordinates.length; k++) {
      if (pointInPolygonRing(point, geometry.coordinates[k])) {
        return false; // Point is inside a hole
      }
    }
    return true;
  }

  if (geometry.type === 'MultiPolygon') {
    for (const polygonCoords of geometry.coordinates) {
      const exterior = polygonCoords[0];
      if (pointInPolygonRing(point, exterior)) {
        let inHole = false;
        for (let k = 1; k < polygonCoords.length; k++) {
          if (pointInPolygonRing(point, polygonCoords[k])) {
            inHole = true;
            break;
          }
        }
        if (!inHole) return true;
      }
    }
    return false;
  }

  return true;
}
