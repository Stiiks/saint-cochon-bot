export interface PrayerOutcome {
    key: string;
    label: string;
    emoji: string;
    color: number;
    quote: string;
    favors: number;
    weight: number;
}

export interface PrayResponse {
    outcome: PrayerOutcome;
    favorsGained: number;
    favorsBalance: number;
    prayedAt: string;
    // Start of the next prayer day (local midnight in the prayer timezone).
    nextPrayerAt: string;
}
