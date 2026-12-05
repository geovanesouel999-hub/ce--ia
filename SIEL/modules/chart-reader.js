function normalizePoints(input) {
  if (Array.isArray(input)) {
    return input.map((point, index) => {
      if (!point || typeof point !== "object" || Array.isArray(point)) {
        throw new TypeError(`Ponto ${index + 1} inválido`);
      }
      if (typeof point.x !== "number" || typeof point.y !== "number" ||
          !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
        throw new TypeError(`Ponto ${index + 1} deve conter x e y numéricos finitos`);
      }
      return { x: point.x, y: point.y };
    });
  }
  if (typeof input !== "string") throw new TypeError("Forneça pontos ou CSV");
  const rows = input.trim().split(/\r?\n/).filter(Boolean);
  if (!rows.length) throw new TypeError("CSV vazio");
  const hasHeader = /^[a-z]/i.test(rows[0]);
  const dataRows = rows.slice(hasHeader ? 1 : 0);
  return dataRows.map((row, index) => {
    const cells = row.split(/[;,\t]/).map(cell => cell.trim());
    if (cells.length !== 2 || cells.some(cell => cell === "")) {
      throw new TypeError(`Linha CSV ${index + (hasHeader ? 2 : 1)} inválida`);
    }
    const x = Number(cells[0]), y = Number(cells[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new TypeError(`Linha CSV ${index + (hasHeader ? 2 : 1)} contém valor não numérico`);
    }
    return { x, y };
  });
}

export function inspectChart(input, options = {}) {
  const points = normalizePoints(input);
  if (points.length < 2) throw new TypeError("São necessários pelo menos dois pontos numéricos");
  const windowSize = options.windowSize ?? Math.min(3, points.length);
  if (!Number.isInteger(windowSize) || windowSize < 2 || windowSize > points.length) {
    throw new TypeError("windowSize deve ser um inteiro entre 2 e a quantidade de pontos");
  }
  const n = points.length;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / n;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / n;
  const denominator = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
  const slope = denominator === 0 ? null :
    points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0) / denominator;
  const first = points[0].y, last = points[n - 1].y;
  const movingAverage = points.map((point, index) => index + 1 < windowSize ? null :
    points.slice(index + 1 - windowSize, index + 1).reduce((sum, item) => sum + item.y, 0) / windowSize);
  return {
    count: n,
    min: Math.min(...points.map(point => point.y)),
    max: Math.max(...points.map(point => point.y)),
    first,
    last,
    change: last - first,
    direction: last > first ? "alta" : last < first ? "queda" : "estável",
    linearSlope: slope,
    movingAverage,
    points
  };
}
