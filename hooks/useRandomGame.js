import {useState, useEffect} from "react";
import {getRandomGame} from "@/services/steam";
import {withMinLoadingTime} from "@/lib/min-loading";

export const useRandomGame = () => {
  const [randomGame, setRandomGame] = useState(null);
  const [gameLoading, setGameLoading] = useState(true);
  const [gameError, setGameError] = useState(null);

  function applyResult(result) {
    if (result.status === "fulfilled") {
      setRandomGame(result.value);
    } else {
      setGameError(result.reason?.message || "Failed to load game");
    }
    setGameLoading(false);
  }

  useEffect(() => {
    // Initial state already says "loading", so state is only set once the
    // request settles.
    let cancelled = false;
    withMinLoadingTime(getRandomGame).then((result) => {
      if (!cancelled) applyResult(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function refetchGame() {
    setGameLoading(true);
    setGameError(null);
    withMinLoadingTime(getRandomGame).then(applyResult);
  }

  return {randomGame, gameLoading, gameError, refetchGame};
};
