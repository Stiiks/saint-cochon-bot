import type { RarityKey } from './common.js';

// Cost and reward of the next consecration of a relic.
export interface ConsecrationStep {
    // Copies of the relic consumed (the player always keeps one).
    copies: number;
    shards: number;
    pointsGained: number;
}

export interface ConsecrationResult {
    relicId: number;
    name: string;
    imageUrl: string | null;
    rarityKey: RarityKey;
    rarityLabel: string;
    rarityEmoji: string;
    rarityColor: number;
    // Level reached (2 to 5).
    level: number;
    copiesSpent: number;
    shardsSpent: number;
    pointsGained: number;
    // Copies of the relic left, the one kept included.
    quantity: number;
    shardsBalance: number;
    // Next step, null at the highest level.
    next: ConsecrationStep | null;
}
