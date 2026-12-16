// Geometry helpers shared by the shatter cutscene and the broken-message view.
// Cut shapes live in data/shatter-cutscene.js as CSS polygon(...) percentages.

export function polygonPoints(clipPath) {
  return [...clipPath.matchAll(/(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
}

// Shared edges between two pieces are exactly the crack lines.
export function getCrackSegments(pieces) {
  const edges = new Map();
  for (const piece of pieces) {
    const points = polygonPoints(piece.clipPath);
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const aKey = `${a.x},${a.y}`;
      const bKey = `${b.x},${b.y}`;
      const key = aKey < bKey ? `${aKey}|${bKey}` : `${bKey}|${aKey}`;
      if (edges.has(key)) {
        edges.get(key).shared = true;
      } else {
        edges.set(key, { a, b, shared: false });
      }
    }
  }
  return [...edges.values()].filter((edge) => edge.shared);
}
