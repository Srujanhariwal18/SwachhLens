import { calculateDistanceMeters } from './duplicateDetection.js';
const distance = (a, b) => calculateDistanceMeters(+a.latitude, +a.longitude, +b.latitude, +b.longitude);
// Open path. Keep the original order if the greedy route would be longer.
export function optimizeWaypoints(start, points) {
  const origin = start ?? points[0],
    pending = points.slice(),
    ordered = [];
  let current = origin;
  while (pending.length) {
    let nearest = 0;
    for (let i = 1; i < pending.length; i++)
      if (distance(current, pending[i]) < distance(current, pending[nearest])) nearest = i;
    current = pending.splice(nearest, 1)[0];
    ordered.push(current);
  }
  const length = (route) =>
    route.reduce((sum, item, i) => sum + distance(i ? route[i - 1] : origin, item), 0);
  const route = length(points) < length(ordered) ? points : ordered;
  return {
    total_distance_km: length(route) / 1000,
    waypoints: route.map((p, i) => ({
      ...p,
      sequence: i + 1,
      distance_to_next_km: route[i + 1] ? distance(p, route[i + 1]) / 1000 : 0,
    })),
  };
}
