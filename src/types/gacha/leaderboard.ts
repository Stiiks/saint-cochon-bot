export interface LeaderboardEntry {
    rank: number;
    discordId: string;
    username: string;
    avatarHash: string | null;
    // Permanent collection points (new relics only).
    points: number;
}

// Permanent collection ranking: points, then whoever reached them first.
export interface LeaderboardResponse {
    entries: LeaderboardEntry[];
    // The requesting player, even outside the top; null if unknown or without points.
    me: LeaderboardEntry | null;
    // Players with at least one point.
    totalPlayers: number;
}
