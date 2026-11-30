export interface CablePoint {
  x: number;
  y: number;
}

/**
 * Computes a deterministic SVG path string between two cable endpoints using
 * optional control points from JSON so identical inputs always yield the same path.
 */
export function computeCablePath(
  start: CablePoint,
  end: CablePoint,
  controlPoints: readonly CablePoint[] = [],
): string {
  if (controlPoints.length >= 2) {
    const [c1, c2] = controlPoints;
    return `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
  }
  if (controlPoints.length === 1) {
    const [c1] = controlPoints;
    return `M ${start.x} ${start.y} Q ${c1.x} ${c1.y}, ${end.x} ${end.y}`;
  }
  const midX = Math.round((start.x + end.x) / 2);
  return `M ${start.x} ${start.y} C ${midX} ${start.y}, ${midX} ${end.y}, ${end.x} ${end.y}`;
}
