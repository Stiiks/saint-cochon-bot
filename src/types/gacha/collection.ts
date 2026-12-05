import type { PityConfig, PityState, RarityKey } from './common.js';
import type { ConsecrationStep } from './consecration.js';

export interface CollectionRelic {
    id: number;
    name: string;
    // description, flavorText and imageUrl stay null until the player owns the relic.
    description: string | null;
    flavorText: string | null;
    imageUrl: string | null;
    rarityKey: RarityKey;
    // 0 = not owned.
    quantity: number;
    // Consecration level, 1 to 5 (0 = not owned).
    level: number;
    // Next consecration, null when not owned or at the highest level.
    nextConsecration: ConsecrationStep | null;
}

export interface CollectionRarity {
    key: RarityKey;
    label: string;
    emoji: string;
    color: number;
    // Relics of this rarity that exist.
    total: number;
    // Distinct relics of this rarity owned by the player.
    owned: number;
}

export interface CollectionResponse {
    player: {
        favors: number;
        shards: number;
        totalPoints: number;
        pullCount: number;
        pity: PityState;
    };
    pityThresholds: PityConfig;
    porcavaliers: { owned: number; total: number };
    rarities: CollectionRarity[];
    relics: CollectionRelic[];
}
