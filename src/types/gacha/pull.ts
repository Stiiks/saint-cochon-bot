import type { PityConfig, PityState, RarityKey } from './common.js';

// Number of pulls requested: an explicit count, or every available favor.
export type PullQuantity = number | 'all';

export interface PullResultItem {
    relicId: number;
    key: string;
    name: string;
    description: string;
    flavorText: string | null;
    imageUrl: string | null;
    rarityKey: RarityKey;
    rarityLabel: string;
    rarityEmoji: string;
    rarityColor: number;
    isDuplicate: boolean;
    shardsGained: number;
    forcedByPity: boolean;
}

export interface PullResponse {
    // Groups every pull of this request (same value as gacha_pulls.batch_id).
    batchId: string;
    quantity: number;
    favorsRemaining: number;
    // Player's shard balance after the pull.
    shardsBalance: number;
    shardsGained: number;
    pointsGained: number;
    // Pity counters after the pull (pulls since the last Epic+ / Legendary).
    pity: PityState;
    // Pity thresholds from gacha_config, so clients can show "guaranteed in N pulls".
    pityThresholds: PityConfig;
    // Porcavaliers collection progress after the pull.
    porcavaliers: { owned: number; total: number };
    results: PullResultItem[];
    // Milestone keys unlocked by this pull (e.g. "porcavaliers_2").
    newMilestones: string[];
}
