export function clamp(value, min, max) {
  if (value < min) return min
  if (value > max) return max
  return value
}

export function normalize(value, min, max) {
  return (value - min) / (max - min)
}

export function randomBetween(min, max) {
  return min + Math.random() * (max - min)
}
