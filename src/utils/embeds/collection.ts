import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder,
    type User,
} from 'discord.js';
import type { CollectionRelic, CollectionResponse, PityConfig, PityState, RarityKey } from '../../types/gacha/index.js';
import { CONSECRATION_MAX_LEVEL, consecrationCost, consecrationLabel, groins } from './consecration.js';
import {
    COLLECTION_BACK_ID,
    COLLECTION_CONSECRATE_ID,
    COLLECTION_MENU_ID,
    COLLECTION_OVERVIEW,
    COLLECTION_RELIC_MENU_ID,
} from './ids.js';

const BAR_LENGTH = 8;

function progressBar(owned: number, total: number): string {
    const filled = total === 0 ? 0 : Math.max(owned > 0 ? 1 : 0, Math.round((owned / total) * BAR_LENGTH));
    return '▰'.repeat(filled) + '▱'.repeat(BAR_LENGTH - filled);
}

function buildCollectionOverview(user: User, data: CollectionResponse): EmbedBuilder {
    const shown = data.rarities.filter((r) => r.total > 0);
    const owned = shown.reduce((sum, r) => sum + r.owned, 0);
    const total = shown.reduce((sum, r) => sum + r.total, 0);
    const percent = total === 0 ? 0 : Math.round((owned / total) * 100);

    // Rarest first
    const lines = [...shown]
        .reverse()
        .map((r) => `${r.emoji} **${r.label}** ${progressBar(r.owned, r.total)} ${r.owned}/${r.total}`);

    const pityLine = (pity: PityState, thresholds: PityConfig): string => {
        const left = (threshold: number, counter: number) => {
            const remaining = threshold - counter;
            return remaining <= 1 ? 'au prochain tirage' : `dans ${remaining} tirages`;
        };
        return [
            `Epic+ garanti ${left(thresholds.pityEpic, pity.pityEpic)}`,
            `Legendary garanti ${left(thresholds.pityLegendary, pity.pityLegendary)}`,
        ].join(' · ');
    };

    return new EmbedBuilder()
        .setColor(0xf1c40f)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle('📖 Collection du culte')
        .setDescription(`${lines.join('\n')}\n\n**Total : ${owned}/${total}** (${percent} %)`)
        .addFields(
            { name: 'Ferveurs', value: `🐷 **${data.player.favors}**`, inline: true },
            { name: 'Éclats de foi', value: `💎 **${data.player.shards}**`, inline: true },
            { name: 'Points', value: `🏅 **${data.player.totalPoints}**`, inline: true },
            {
                name: 'Porcavaliers',
                value: `🐴 **${data.porcavaliers.owned}/${data.porcavaliers.total}**`,
                inline: true,
            },
            { name: 'Offrandes faites', value: `🙏 **${data.player.pullCount}**`, inline: true },
        )
        .setFooter({ text: pityLine(data.player.pity, data.pityThresholds) });
}

function buildCollectionRarityPage(user: User, data: CollectionResponse, rarityKey: RarityKey): EmbedBuilder {
    const rarity = data.rarities.find((r) => r.key === rarityKey);
    if (!rarity) return buildCollectionOverview(user, data);

    // Every name is shown; only owned relics can be opened in detail
    const relics = data.relics.filter((r) => r.rarityKey === rarityKey);
    const lines = relics.map((r) =>
        r.quantity > 0
            ? `✅ **${r.name}** ${groins(r.level)}${r.quantity > 1 ? ` ×${r.quantity}` : ''}`
            : `❔ ${r.name}`,
    );

    return new EmbedBuilder()
        .setColor(rarity.color)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle(`${rarity.emoji} ${rarity.label} · ${rarity.owned}/${rarity.total}`)
        .setDescription(lines.join('\n') || 'Rien ici pour le moment.')
        .setFooter({
            text: relics.some((r) => r.quantity > 0)
                ? '✅ possédée · ❔ manquante · 🐽 niveau de consécration · Sélectionnez une relique pour la consacrer'
                : '❔ manquante · Obtenez-les avec /offrande, /shop ou /trade',
        });
}

// `page` is COLLECTION_OVERVIEW or a rarity key.
export function buildCollectionPage(user: User, data: CollectionResponse, page: string): EmbedBuilder {
    return page === COLLECTION_OVERVIEW
        ? buildCollectionOverview(user, data)
        : buildCollectionRarityPage(user, data, page as RarityKey);
}

export function buildCollectionMenu(
    data: CollectionResponse,
    current: string,
): ActionRowBuilder<StringSelectMenuBuilder> {
    const options = [
        new StringSelectMenuOptionBuilder()
            .setLabel('Vue d\'ensemble')
            .setValue(COLLECTION_OVERVIEW)
            .setEmoji('📖')
            .setDefault(current === COLLECTION_OVERVIEW),
        // Rarest first, same order as the overview
        ...[...data.rarities]
            .filter((r) => r.total > 0)
            .reverse()
            .map((r) =>
                new StringSelectMenuOptionBuilder()
                    .setLabel(`${r.label} (${r.owned}/${r.total})`)
                    .setValue(r.key)
                    .setEmoji(r.emoji)
                    .setDefault(current === r.key),
            ),
    ];

    return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(COLLECTION_MENU_ID)
            .setPlaceholder('Choisir une page')
            .addOptions(options),
    );
}

// What the collection message currently shows.
export interface CollectionViewState {
    // COLLECTION_OVERVIEW or a rarity key.
    page: string;
    // Set when a relic's detail sheet is open.
    relicId?: number;
}

function buildRelicDetailEmbed(user: User, data: CollectionResponse, relic: CollectionRelic): EmbedBuilder {
    const rarity = data.rarities.find((r) => r.key === relic.rarityKey);

    const embed = new EmbedBuilder()
        .setColor(rarity?.color ?? 0x95a5a6)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle(`${rarity?.emoji ?? ''} ${relic.name}`.trim())
        .setDescription([relic.description, relic.flavorText].filter(Boolean).join('\n\n'))
        .addFields(
            { name: 'Rareté', value: `${rarity?.emoji ?? ''} ${rarity?.label ?? relic.rarityKey}`.trim(), inline: true },
            { name: 'Exemplaires', value: `×${relic.quantity}`, inline: true },
            { name: 'Consécration', value: `${consecrationLabel(relic.level)} (${relic.level}/${CONSECRATION_MAX_LEVEL})`, inline: true },
            {
                name: 'Prochaine consécration',
                value: relic.nextConsecration
                    ? `→ ${consecrationLabel(relic.level + 1)} : ${consecrationCost(relic.nextConsecration)}`
                    : '✨ Divine : le Saint-Cochon ne peut rien lui accorder de plus.',
            },
        );
    if (relic.imageUrl) embed.setImage(relic.imageUrl);
    return embed;
}

// Menu listing the relics the player owns in a rarity; null if there is none.
function buildRelicMenu(
    data: CollectionResponse,
    rarityKey: RarityKey,
    selectedId?: number,
): ActionRowBuilder<StringSelectMenuBuilder> | null {
    const owned = data.relics.filter((r) => r.rarityKey === rarityKey && r.quantity > 0);
    if (owned.length === 0) return null;

    // Discord allows at most 25 options per menu
    const options = owned.slice(0, 25).map((r) =>
        new StringSelectMenuOptionBuilder()
            .setLabel(r.name.slice(0, 100))
            .setValue(String(r.id))
            .setDescription(`${consecrationLabel(r.level)} · ×${r.quantity}`)
            .setDefault(r.id === selectedId),
    );

    return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(COLLECTION_RELIC_MENU_ID)
            .setPlaceholder('Voir le détail d\'une relique')
            .addOptions(options),
    );
}

// Back button, plus the consecration button while the relic can still be consecrated.
// The button stays visible but disabled when the duplicates or the shards are missing.
function buildDetailRow(data: CollectionResponse, relic: CollectionRelic, label: string): ActionRowBuilder<ButtonBuilder> {
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId(COLLECTION_BACK_ID)
            .setLabel(`↩ Retour : ${label}`)
            .setStyle(ButtonStyle.Secondary),
    );

    const step = relic.nextConsecration;
    if (step) {
        const affordable = relic.quantity - 1 >= step.copies && data.player.shards >= step.shards;
        row.addComponents(
            new ButtonBuilder()
                .setCustomId(COLLECTION_CONSECRATE_ID)
                .setLabel('Consacrer')
                .setEmoji('🕯️')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(!affordable),
        );
    }
    return row;
}

// Embed and components for the current state of the collection message.
export function buildCollectionView(user: User, data: CollectionResponse, state: CollectionViewState) {
    // A detail sheet can only be opened for an owned relic
    const relic =
        state.relicId === undefined
            ? undefined
            : data.relics.find((r) => r.id === state.relicId && r.quantity > 0);

    const embed = relic
        ? buildRelicDetailEmbed(user, data, relic)
        : buildCollectionPage(user, data, state.page);

    const components: Array<ActionRowBuilder<StringSelectMenuBuilder> | ActionRowBuilder<ButtonBuilder>> = [
        buildCollectionMenu(data, state.page),
    ];

    if (state.page !== COLLECTION_OVERVIEW) {
        const relicMenu = buildRelicMenu(data, state.page as RarityKey, relic?.id);
        if (relicMenu) components.push(relicMenu);
    }
    if (relic) {
        const rarity = data.rarities.find((r) => r.key === state.page);
        components.push(buildDetailRow(data, relic, rarity?.label ?? 'liste'));
    }

    return { embeds: [embed], components };
}
