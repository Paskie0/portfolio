// Runs `fn` but doesn't settle before `ms` has passed, so loading states
// (shimmer text, the dice spin) always get to play out instead of flashing.
// Resolves to a Promise.allSettled-style result: {status, value | reason}.
export async function withMinLoadingTime(fn, ms = 3000) {
  const [result] = await Promise.allSettled([
    fn(),
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
  return result;
}
