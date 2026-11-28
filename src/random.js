/**
 * Returns an integer in [0, max) using crypto.getRandomValues when available.
 * Rejection sampling avoids modulo bias.
 */
export function randomIndex(max) {
  if (max <= 0) return 0;

  if (window.crypto && typeof window.crypto.getRandomValues === "function") {
    const range = 0x100000000;
    const limit = Math.floor(range / max) * max;
    const buffer = new Uint32Array(1);

    do {
      window.crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);

    return buffer[0] % max;
  }

  return Math.floor(Math.random() * max);
}

export function shuffle(total) {
  const numbers = Array.from({ length: total }, (_, index) => index + 1);

  for (let i = numbers.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    const temp = numbers[i];
    numbers[i] = numbers[j];
    numbers[j] = temp;
  }

  return numbers;
}
