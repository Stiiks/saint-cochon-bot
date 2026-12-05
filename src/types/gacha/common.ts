// Building blocks shared by every gacha feature (mirror of saint-cochon-api types/gacha).

export type RarityKey = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

// Business error codes returned by the API (kept in sync with saint-cochon-api).
export const GACHA_ERROR_CODES = [
    'PLAYER_NOT_FOUND',
    'CONFIG_MISSING',
    'INVALID_QUANTITY',
    'INSUFFICIENT_FAVORS',
    'INSUFFICIENT_SHARDS',
    'EMPTY_POOL',
    'ALREADY_PRAYED',
    'FORBIDDEN',
    'NOT_A_DUPLICATE',
    'ALREADY_OWNED',
    'RELIC_NOT_FOUND',
    'RELIC_NOT_OWNED',
    'NOT_ENOUGH_COPIES',
    'MAX_LEVEL_REACHED',
    'TRADE_NOT_FOUND',
    'TRADE_INVALID',
    'TRADE_CLOSED',
    'TRADE_EXPIRED',
    'TRADE_UNAVAILABLE',
    'TRADE_LIMIT_REACHED',
    'TRADE_TOO_MANY_PENDING',
] as const;

export type GachaErrorCode = (typeof GACHA_ERROR_CODES)[number];

export interface ApiErrorBody {
    error?: string;
    message?: string;
    retryAt?: string;
}

export interface PityState {
    pityEpic: number;
    pityLegendary: number;
}

// Pity thresholds from gacha_config (same shape as PityState).
export interface PityConfig {
    pityEpic: number;
    pityLegendary: number;
}

// Distinct Porcavaliers owned, out of the four.
export interface PorcavalierProgress {
    owned: number;
    total: number;
}
