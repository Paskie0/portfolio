"use client";

import { useRef, useState } from "react";
import { useRandomGame } from "@/hooks/useRandomGame";
import Link from "next/link";
import Dice from "@/components/icons/Dice";
import { getRotationDegrees } from "@/lib/utils";

export default function RandomGame() {
  const { randomGame, gameLoading, gameError, refetchGame } = useRandomGame();
  const buttonRef = useRef(null);
  // The only load after the first one is a click on the dice, so once the
  // user has rolled, any loading state is a user roll (full spin animation).
  const [hasRolled, setHasRolled] = useState(false);
  const isRefetching = hasRolled && gameLoading;

  function handleRefetch() {
    if (buttonRef.current) {
      buttonRef.current.style.setProperty(
        "--dice-start",
        `${getRotationDegrees(buttonRef.current)}deg`,
      );
    }
    setHasRolled(true);
    refetchGame();
  }

  return (
    <div className="flex flex-row-reverse sm:flex-row gap-1 items-center min-w-0">
      {gameLoading ? (
        <span className="shimmer">Rolling the dice...</span>
      ) : gameError ? (
        <span>The dice landed on a corner...</span>
      ) : (
        <Link
          href={`https://store.steampowered.com/app/${randomGame.appid}`}
          className="hover:text-accent-fun truncate min-w-0 max-w-[70vw] xs:m-w-[80vw] sm:max-w-[45vw] lg:max-w-80"
        >
          {randomGame.name}
        </Link>
      )}
      <button
        ref={buttonRef}
        onClick={handleRefetch}
        disabled={gameLoading}
        className={`shrink-0 cursor-pointer duration-300 disabled:cursor-default ${isRefetching ? "animate-dice-spin" : gameLoading ? "animate-dice-spin-simple" : "hover:rotate-90"}`}
      >
        <Dice
          className={`rotate-90 text-accent-fun ${gameError && !gameLoading ? "rotate-45" : ""}`}
        />
      </button>
    </div>
  );
}
