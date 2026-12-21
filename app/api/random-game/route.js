import {STEAM_ID} from "@/data/data";

export async function GET() {
  try {
    const response = await fetch(
      `https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v0001/?key=${process.env.STEAM_API_KEY}&steamid=${STEAM_ID}&format=json`,
      {next: {revalidate: 1800}}
    );

    if (!response.ok) {
      throw new Error(`Steam API error: ${response.status}`);
    }

    const gamesData = await response.json();
    // Steam omits `games` entirely when nothing was played in the last two weeks.
    const recentGames = gamesData.response?.games ?? [];

    if (recentGames.length === 0) {
      return Response.json({error: "No recently played games"}, {status: 404});
    }

    // Return the whole list; the client picks from it with a shuffle bag so
    // it can avoid repeats across rolls (see services/steam.js).
    return Response.json({games: recentGames.map(({appid, name}) => ({appid, name}))});
  } catch (error) {
    console.error("Steam API error:", error);
    return Response.json({error: "Failed to fetch random game"}, {status: 500});
  }
}
