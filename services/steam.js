// Shuffle bag: every recently played game is shown once (in random order)
// before any of them repeats. Lives at module scope so it survives rerolls
// for the lifetime of the page.
let bag = [];
let dealt = new Set(); // appids already shown in the current round
let lastAppid = null;

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function drawGame(games) {
  const currentIds = new Set(games.map((game) => game.appid));

  // Sync the bag with the latest list: drop games that fell out of the
  // two-week window, and mix in newly played ones that haven't been shown yet.
  bag = bag.filter((game) => currentIds.has(game.appid));
  const inBag = new Set(bag.map((game) => game.appid));
  for (const game of games) {
    if (!inBag.has(game.appid) && !dealt.has(game.appid)) {
      bag.splice(Math.floor(Math.random() * (bag.length + 1)), 0, game);
    }
  }

  // Round finished: start a new one, making sure it doesn't open with the
  // game that closed the previous round.
  if (bag.length === 0) {
    dealt = new Set();
    bag = shuffle(games);
    if (bag.length > 1 && bag[0].appid === lastAppid) {
      const swap = 1 + Math.floor(Math.random() * (bag.length - 1));
      [bag[0], bag[swap]] = [bag[swap], bag[0]];
    }
  }

  const game = bag.shift();
  dealt.add(game.appid);
  lastAppid = game.appid;
  return game;
}

export const getRandomGame = async () => {
  const response = await fetch("/api/random-game");

  if (!response.ok) {
    throw new Error("Failed to fetch random game");
  }

  const {games} = await response.json();
  return drawGame(games);
};
