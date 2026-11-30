export function shuffle<T>(arr: readonly T[]): T[] {
  const array = [...arr];
  let currentIndex = array.length;

  while (currentIndex !== 0) {
    const randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex -= 1;

    const current = array[currentIndex];
    array[currentIndex] = array[randomIndex];
    array[randomIndex] = current;
  }

  return array;
}
