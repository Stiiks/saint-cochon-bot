import type { User } from 'discord.js';
import { env } from '../config/env.js';
import {
    GACHA_ERROR_CODES,
    type ApiErrorBody,
    type GachaErrorCode,
    type CollectionResponse,
    type ConsecrationResult,
    type PrayResponse,
    type PullQuantity,
    type PullResponse,
    type ShopAvailableResponse,
    type PurchaseResult,
    type LeaderboardResponse,
    type TradeAcceptResult,
    type TradeCandidatesResponse,
    type TradeOfferView,
    type TradeResponseOptions,
} from '../types/gacha/index.js';

const KNOWN_CODES: readonly string[] = GACHA_ERROR_CODES;

export class GachaApiError extends Error {
    readonly status: number;
    readonly code: GachaErrorCode | 'UNREACHABLE' | 'UNKNOWN';
    readonly retryAt?: Date;

    constructor(
        status: number,
        code: GachaErrorCode | 'UNREACHABLE' | 'UNKNOWN',
        message: string,
        retryAt?: Date,
    ) {
        super(message);
        this.name = 'GachaApiError';
        this.status = status;
        this.code = code;
        this.retryAt = retryAt;
    }
}

// Identity sent to the API; the bot is trusted through the shared secret header.
function toApiUser(user: User) {
    return { id: user.id, username: user.username, avatar: user.avatar };
}

async function post<T>(path: string, body: unknown): Promise<T> {
    let res: Response;

    try {
        res = await fetch(`${env.API_URL}${path}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Bot-Secret': env.BOT_SECRET,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(10_000),
        });
    }
    catch {
        throw new GachaApiError(0, 'UNREACHABLE', 'API unreachable');
    }

    if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as ApiErrorBody;
        const code = data.error && KNOWN_CODES.includes(data.error) ? (data.error as GachaErrorCode) : 'UNKNOWN';

        throw new GachaApiError(
            res.status,
            code,
            data.message ?? res.statusText,
            data.retryAt ? new Date(data.retryAt) : undefined,
        );
    }

    return (await res.json()) as T;
}

async function get<T>(path: string): Promise<T> {
    let res: Response;

    try {
        res = await fetch(`${env.API_URL}${path}`, {
            method: 'GET',
            headers: {
                'X-Bot-Secret': env.BOT_SECRET,
            },
            signal: AbortSignal.timeout(10_000),
        });
    }
    catch {
        throw new GachaApiError(0, 'UNREACHABLE', 'API unreachable');
    }

    if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as ApiErrorBody;
        const code = data.error && KNOWN_CODES.includes(data.error) ? (data.error as GachaErrorCode) : 'UNKNOWN';

        throw new GachaApiError(
            res.status,
            code,
            data.message ?? res.statusText,
            data.retryAt ? new Date(data.retryAt) : undefined,
        );
    }

    return (await res.json()) as T;
}

export const gachaApi = {
    pray: (user: User) => post<PrayResponse>('/gacha/pray', { user: toApiUser(user) }),
    pull: (user: User, quantity: PullQuantity) => post<PullResponse>('/gacha/pull', { user: toApiUser(user), quantity }),
    collection: (user: User) => post<CollectionResponse>('/gacha/collection', { user: toApiUser(user) }),
    shop: {
        available: (user: User) => post<ShopAvailableResponse>('/gacha/shop/available', { user: toApiUser(user) }),
        purchase: (user: User, relicId: number) => post<PurchaseResult>('/gacha/shop/purchase', { user: toApiUser(user), relicId }),
    },
    consecrate: (user: User, relicId: number) =>
        post<ConsecrationResult>('/gacha/consecrate', { user: toApiUser(user), relicId }),
    leaderboard: (user: User) => get<LeaderboardResponse>(`/gacha/leaderboard?discordId=${user.id}`),
    trade: {
        candidates: (user: User, offeredRelicId: number) =>
            post<TradeCandidatesResponse>('/gacha/trade/candidates', { user: toApiUser(user), offeredRelicId }),
        create: (user: User, offeredRelicId: number, wantedRelicIds: number[]) =>
            post<TradeOfferView>('/gacha/trade/create', { user: toApiUser(user), offeredRelicId, wantedRelicIds }),
        options: (user: User, tradeId: number) =>
            post<TradeResponseOptions>('/gacha/trade/options', { user: toApiUser(user), tradeId }),
        accept: (user: User, tradeId: number, givenRelicId: number) =>
            post<TradeAcceptResult>('/gacha/trade/accept', { user: toApiUser(user), tradeId, givenRelicId }),
        cancel: (user: User, tradeId: number) =>
            post<TradeOfferView>('/gacha/trade/cancel', { user: toApiUser(user), tradeId }),
    },
};
