import type { PorcavalierProgress, RarityKey } from './common.js';

export interface ShopRarity {
    key: RarityKey;
    label: string;
    emoji: string;
    color: number;
    // Relics of this rarity currently for sale to the player.
    available: number;
}

// A relic for sale. The player does not own it yet: only its name is shown.
export interface ShopRelic {
    id: number;
    name: string;
    rarityKey: RarityKey;
    price: number;
    // In no active banner, so priced with the archive multiplier.
    isArchive: boolean;
}

export interface ShopAvailableResponse {
    shardsBalance: number;
    archiveMultiplier: number;
    // Every rarity, from Common to Legendary.
    rarities: ShopRarity[];
    // Sorted by rarity (Common first), then by price and id.
    relics: ShopRelic[];
}

// The bought relic is revealed in full, like a pull result.
export interface PurchaseResult {
    relicId: number;
    name: string;
    description: string;
    flavorText: string | null;
    imageUrl: string | null;
    rarityKey: RarityKey;
    rarityLabel: string;
    rarityEmoji: string;
    rarityColor: number;
    price: number;
    isArchive: boolean;
    shardsBalance: number;
    pointsGained: number;
    porcavaliers: PorcavalierProgress;
    newMilestones: string[];
}
