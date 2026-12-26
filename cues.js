// Seconds on the original 25 fps edit. All coordinates are fractions of the frame.
function choreography(t) {
  const bell = (at, width) => Math.exp(-(((t - at) / width) ** 2))
  const hits = [2.32, 5.32, 9.32, 14.36, 19.84, 23.95, 27.4, 33.5, 39.84]
  const cut = hits.reduce((v, at) => v + bell(at, 0.082), 0)
  const iris = t > 14.36 && t < 19.9
  const wings = bell(26.8, 0.82)
  return {
    x: 0.5, y: iris ? 0.335 + Math.min(0.05, (t - 14.36) * 0.011) : 0.48,
    cut, wings,
    spin: iris ? 0.24 * bell(15.13, 0.56) + 0.85 * bell(19.48, 0.55) : 0,
    orbit: iris ? Math.min(1, (t - 14.36) * 3, (19.9 - t) * 2) : 0,
    lift: bell(32.5, 3.6) + bell(38.2, 1.4),
    cold: t < 2.32 || (t > 5.32 && t < 9.32) || iris,
    end: Math.min(1, Math.max(0, (41.32 - t) * 2))
  }
}
if (typeof module !== 'undefined') module.exports = choreography
