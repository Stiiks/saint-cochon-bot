import type { ConsecrationResult, ConsecrationStep } from '../../types/gacha/index.js';

// Consecration levels of a relic, from 1 (obtained) to 5. The groins make the level readable
// at a glance, the name gives it its place in the cult.
export const CONSECRATION_NAMES = ['Profane', 'Bénite', 'Vénérée', 'Sacrée', 'Divine'] as const;
export const CONSECRATION_MAX_LEVEL = CONSECRATION_NAMES.length;

export function groins(level: number): string {
    return '🐽'.repeat(Math.max(0, Math.min(level, CONSECRATION_MAX_LEVEL)));
}

export function consecrationName(level: number): string {
    return CONSECRATION_NAMES[level - 1] ?? '';
}

// "🐽🐽🐽 Vénérée"
export function consecrationLabel(level: number): string {
    return `${groins(level)} ${consecrationName(level)}`;
}

// Cost of the next step: "1 doublon + 💎 15 éclats · +8 pts"
export function consecrationCost(step: ConsecrationStep): string {
    const parts = [`${step.copies} doublon${step.copies > 1 ? 's' : ''} + 💎 ${step.shards} éclats`];
    if (step.pointsGained > 0) parts.push(`+${step.pointsGained} pts`);
    return parts.join(' · ');
}

// Announcement shown above the collection after a consecration.
export function consecrationNotice(result: ConsecrationResult): string {
    const offering = `${result.copiesSpent} doublon${result.copiesSpent > 1 ? 's' : ''}`;
    const points = result.pointsGained > 0 ? ` · +${result.pointsGained} pts` : '';
    return `🕯️ Le Saint-Cochon accepte vos ${offering}. **${result.name}** est désormais ` +
        `**${consecrationName(result.level)}** ${groins(result.level)}${points}`;
}
