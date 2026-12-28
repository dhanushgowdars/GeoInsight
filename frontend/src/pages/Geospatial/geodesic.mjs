// Display helpers for the API's per-feature geodesic comparison.
// Records saved by earlier API versions have no geodesic_measurement.

const format = (value, digits = 3) => value.toLocaleString('en-IN', { maximumFractionDigits: digits });

export function geodesicSummary(item) {
  const geodesic = item?.geodesic_measurement;
  if (!geodesic || !Number.isFinite(geodesic.value)) return null;
  const unit = geodesic.unit === 'm2' ? 'm²' : geodesic.unit;
  const { difference, relative_difference_percent: percent } = geodesic;
  let comparison = 'Unavailable';
  if (Number.isFinite(difference)) {
    const sign = difference > 0 ? '+' : difference < 0 ? '−' : '';
    comparison = `${sign}${format(Math.abs(difference))} ${unit}`;
    if (Number.isFinite(percent)) comparison += ` (${sign}${format(Math.abs(percent), 4)}%)`;
  }
  return { value: `${format(geodesic.value)} ${unit}`, difference: comparison };
}
