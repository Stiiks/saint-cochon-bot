import type { RarityKey } from './common.js';

/* ---- Shared pieces ---- */

export type TradeStatus = 'pending' | 'completed' | 'cancelled' | 'expired';

export interface TradeRelic {
    id: number;
    name: string;
    imageUrl: string | null;
}

export interface TradeRarity {
    key: RarityKey;
    label: string;
    emoji: string;
    color: number;
}

export interface TradePlayer {
    discordId: string;
    username: string;
}

// A relic the initiator may ask for, with what they already own of it.
export interface TradeCandidate extends TradeRelic {
    // Consecration level of the initiator's copy, 0 = not owned.
    level: number;
}

/* ---- Offer ---- */

// Public view of an offer: everything the bot needs to render the offer message.
export interface TradeOfferView {
    id: number;
    status: TradeStatus;
    rarity: TradeRarity;
    // Shards paid by EACH player when the trade completes.
    fee: number;
    initiator: TradePlayer;
    offered: TradeRelic;
    wanted: TradeRelic[];
    // Set once the trade is completed.
    respondent: TradePlayer | null;
    given: TradeRelic | null;
    expiresAt: string;
    createdAt: string;
    closedAt: string | null;
}

// Before creating an offer: what the initiator may ask in exchange for the offered relic.
export interface TradeCandidatesResponse {
    offered: TradeRelic;
    rarity: TradeRarity;
    fee: number;
    shardsBalance: number;
    // Active relics of the same rarity, owned or not.
    candidates: TradeCandidate[];
    maxWanted: number;
}

// Before accepting: the offer and the wanted relics this player can give right now.
export interface TradeResponseOptions {
    trade: TradeOfferView;
    givable: TradeRelic[];
    // Whether the offered relic would be new for this player (false = an extra copy, no points).
    receivesNew: boolean;
    shardsBalance: number;
}

/* ---- Completion ---- */

export interface TradePartyOutcome {
    discordId: string;
    received: TradeRelic;
    gave: TradeRelic;
    // false when the received relic was already owned: an extra copy, without points.
    isNew: boolean;
    pointsGained: number;
    shardsBalance: number;
    porcavaliers: { owned: number; total: number };
    newMilestones: string[];
}

export interface TradeAcceptResult {
    trade: TradeOfferView;
    initiator: TradePartyOutcome;
    respondent: TradePartyOutcome;
    // Other pending offers of both players, cancelled because they already traded today.
    cancelledTradeIds: number[];
}
