export function random(seed: number) {
  let state = seed >>> 0;
  function int(min: number, max: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + Math.floor((state / 4294967296) * (max - min + 1));
  }
  return { int, state: () => state };
}
