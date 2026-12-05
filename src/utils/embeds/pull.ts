import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    type User,
} from 'discord.js';
import type { PityConfig, PityState, PullResponse, PullResultItem, RarityKey } from '../../types/gacha/index.js';
import { PULL_BUTTON_PREFIX } from './ids.js';

const RARITY_ORDER: readonly RarityKey[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const rarityRank = (key: RarityKey) => RARITY_ORDER.indexOf(key);

export function buildLoadingEmbed(text: string, color = 0x95a5a6): EmbedBuilder {
    return new EmbedBuilder().setColor(color).setDescription(text);
}

// Highest rarity of the batch (first one wins on ties).
export function bestResult(results: readonly PullResultItem[]): PullResultItem {
    return results.reduce((best, r) => (rarityRank(r.rarityKey) > rarityRank(best.rarityKey) ? r : best));
}

// "Epic+ guaranteed in N pulls · Legendary guaranteed in N pulls"
function pityLine(pity: PityState, thresholds: PityConfig): string {
    const left = (threshold: number, counter: number) => {
        const remaining = threshold - counter;
        return remaining <= 1 ? 'au prochain tirage' : `dans ${remaining} tirages`;
    };
    return [
        `Epic+ garanti ${left(thresholds.pityEpic, pity.pityEpic)}`,
        `Legendary garanti ${left(thresholds.pityLegendary, pity.pityLegendary)}`,
    ].join(' · ');
}

function batchDescription(results: readonly PullResultItem[]): string {
    const best = bestResult(results);

    // One entry per distinct relic, with a ×N counter for duplicates inside the batch
    const groups = new Map<number, { item: PullResultItem; count: number; isNew: boolean }>();
    for (const r of results) {
        const group = groups.get(r.relicId);
        if (group) group.count++;
        else groups.set(r.relicId, { item: r, count: 1, isNew: !r.isDuplicate });
    }

    // Highlight: the best relic gets the same treatment as a single pull
    const bestGroup = groups.get(best.relicId)!;
    const header =
        `**${best.rarityEmoji} ${best.name}**` +
        `${bestGroup.count > 1 ? ` ×${bestGroup.count}` : ''}` +
        `${bestGroup.isNew ? ' ✨' : ''} · ${best.rarityLabel}`;
    const highlight = `${header}\n${best.description}${best.flavorText ? `\n\n${best.flavorText}` : ''}`;

    // Everything else as a compact list, rarest first (the best relic is not repeated)
    const others = [...groups.values()]
        .filter((g) => g.item.relicId !== best.relicId)
        .sort((a, b) => rarityRank(b.item.rarityKey) - rarityRank(a.item.rarityKey))
        .map(
            (g) =>
                `${g.item.rarityEmoji} **${g.item.name}**${g.count > 1 ? ` ×${g.count}` : ''}${g.isNew ? ' ✨' : ''}`,
        );

    return [highlight, others.join('\n'), '✨ = nouvelle relique'].filter(Boolean).join('\n\n');
}

export function buildPullEmbed(user: User, res: PullResponse): EmbedBuilder {
    const best = bestResult(res.results);
    const embed = new EmbedBuilder()
        .setColor(best.rarityColor)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() });

    if (res.results.length === 1) {
        const relic = res.results[0];
        embed
            .setTitle(`${relic.rarityEmoji} ${relic.name}`)
            .setDescription([relic.description, relic.flavorText].filter(Boolean).join('\n\n'))
            .addFields({
                name: relic.rarityLabel,
                value: relic.isDuplicate
                    ? `♻️ Doublon, +${relic.shardsGained} éclats de foi`
                    : '✨ Nouvelle relique !',
            });
        if (relic.imageUrl) embed.setImage(relic.imageUrl);
    }
    else {
        embed.setTitle(`🐽 Offrande ×${res.quantity}`).setDescription(batchDescription(res.results));
        if (best.imageUrl) embed.setImage(best.imageUrl);
    }

    embed.addFields(
        { name: 'Ferveurs restantes', value: `🐷 **${res.favorsRemaining}**`, inline: true },
        {
            name: 'Éclats de foi',
            value: `💎 **${res.shardsBalance}**${res.shardsGained > 0 ? ` (+${res.shardsGained})` : ''}`,
            inline: true,
        },
        {
            name: 'Porcavaliers',
            value: `🐴 **${res.porcavaliers.owned}/${res.porcavaliers.total}**`,
            inline: true,
        },
    );

    if (res.newMilestones.length > 0) {
        embed.addFields({
            name: '🏆 Jalon débloqué',
            value: res.newMilestones
                .map((key) => `Porcavaliers ${key.split('_')[1]}/${res.porcavaliers.total}`)
                .join('\n'),
        });
    }

    return embed.setFooter({ text: pityLine(res.pity, res.pityThresholds) });
}

export function buildPullButtons(favors: number, disabled = false): ActionRowBuilder<ButtonBuilder> {
    const button = (id: string, label: string, needed: number, style = ButtonStyle.Primary) =>
        new ButtonBuilder()
            .setCustomId(`${PULL_BUTTON_PREFIX}${id}`)
            .setLabel(label)
            .setStyle(style)
            .setDisabled(disabled || favors < needed);

    return new ActionRowBuilder<ButtonBuilder>().addComponents(
        button('1', 'Offrir ×1', 1),
        button('5', '×5', 5),
        button('10', '×10', 10),
        button('all', 'Tout', 1, ButtonStyle.Secondary),
    );
}
