import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    StringSelectMenuBuilder,
    type User,
} from 'discord.js';
import type { PurchaseResult, RarityKey, ShopAvailableResponse, ShopRarity, ShopRelic } from '../../types/gacha/index.js';
import { SHOP_BACK_ID, SHOP_CONFIRM_ID, SHOP_LIST_ID, SHOP_RARITY_ID } from './ids.js';

const SHOP_COLOR = 0x2ecc71;
const MILESTONE_COLOR = 0xf39c12;
// Discord limit: 25 options per select menu.
const MAX_MENU_OPTIONS = 25;

// What the shop message currently shows.
export type ShopViewState =
    | { view: 'rarities' }
    | { view: 'list'; rarity: RarityKey }
    | { view: 'confirm'; rarity: RarityKey; relicId: number }
    // Rendered by buildShopPurchaseView; back leads to the rarity the relic came from.
    | { view: 'purchased'; rarity: RarityKey };

type ShopRow = ActionRowBuilder<StringSelectMenuBuilder> | ActionRowBuilder<ButtonBuilder>;

const shards = (amount: number) => `💎 **${amount}**`;
const archiveNote = (data: ShopAvailableResponse) =>
    `📦 = archivée, absente des bannières actives (prix ×${data.archiveMultiplier})`;

function rarityOf(data: ShopAvailableResponse, key: RarityKey): ShopRarity {
    return data.rarities.find((r) => r.key === key)!;
}

function relicLine(data: ShopAvailableResponse, relic: ShopRelic): string {
    const lock = relic.price > data.shardsBalance ? '🔒 ' : '';
    return `${lock}**${relic.name}**${relic.isArchive ? ' 📦' : ''} · ${shards(relic.price)}`;
}

function backButton(label: string): ActionRowBuilder<ButtonBuilder> {
    return new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(SHOP_BACK_ID).setLabel(`↩ ${label}`).setStyle(ButtonStyle.Secondary),
    );
}

/* ---- Rarities (home) ---- */

function buildRaritiesView(user: User, data: ShopAvailableResponse): { embed: EmbedBuilder; rows: ShopRow[] } {
    const forSale = data.rarities.filter((r) => r.available > 0);

    // Rarest first, with the price range of each rarity
    const lines = [...forSale].reverse().map((r) => {
        const prices = data.relics.filter((relic) => relic.rarityKey === r.key).map((relic) => relic.price);
        const min = Math.min(...prices);
        const max = Math.max(...prices);
        return `${r.emoji} **${r.label}** · ${r.available} relique(s) · ${min === max ? min : `${min}–${max}`} 💎`;
    });

    const embed = new EmbedBuilder()
        .setColor(SHOP_COLOR)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle('🏪 Boutique du Saint-Cochon')
        .setDescription(
            forSale.length > 0
                ? `Vos éclats achètent les reliques qui vous manquent.\n\n${lines.join('\n')}`
                : '✨ Votre collection est complète : le Saint-Cochon n\'a plus rien à vous vendre.',
        )
        .addFields({ name: 'Vos éclats', value: shards(data.shardsBalance), inline: true });

    const rows: ShopRow[] = [];
    if (forSale.length > 0) {
        rows.push(
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(SHOP_RARITY_ID)
                    .setPlaceholder('Choisir une rareté')
                    .addOptions(
                        [...forSale].reverse().map((r) => ({
                            label: `${r.label} (${r.available})`,
                            value: r.key,
                            emoji: r.emoji,
                        })),
                    ),
            ),
        );
    }
    return { embed, rows };
}

/* ---- Relics of a rarity ---- */

function buildListView(user: User, data: ShopAvailableResponse, key: RarityKey): { embed: EmbedBuilder; rows: ShopRow[] } {
    const rarity = rarityOf(data, key);
    const relics = data.relics.filter((r) => r.rarityKey === key);

    const embed = new EmbedBuilder()
        .setColor(rarity.color)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle(`🏪 ${rarity.emoji} ${rarity.label}`)
        .setDescription(relics.map((r) => relicLine(data, r)).join('\n') || 'Plus rien à acheter dans cette rareté.')
        .addFields({ name: 'Vos éclats', value: shards(data.shardsBalance), inline: true })
        .setFooter({
            text: [relics.some((r) => r.isArchive) ? archiveNote(data) : '', '🔒 = pas assez d\'éclats']
                .filter(Boolean)
                .join(' · '),
        });

    const rows: ShopRow[] = [];
    if (relics.length > 0) {
        rows.push(
            new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(SHOP_LIST_ID)
                    .setPlaceholder('Choisir une relique')
                    .addOptions(
                        relics.slice(0, MAX_MENU_OPTIONS).map((r) => {
                            const missing = r.price - data.shardsBalance;
                            return {
                                label: r.name.slice(0, 100),
                                value: String(r.id),
                                emoji: missing > 0 ? '🔒' : rarity.emoji,
                                description: missing > 0 ? `${r.price} 💎 · il vous en manque ${missing}` : `${r.price} 💎`,
                            };
                        }),
                    ),
            ),
        );
    }
    rows.push(backButton('Raretés'));
    return { embed, rows };
}

/* ---- Confirmation ---- */

function buildConfirmView(user: User, data: ShopAvailableResponse, relic: ShopRelic): { embed: EmbedBuilder; rows: ShopRow[] } {
    const rarity = rarityOf(data, relic.rarityKey);
    const missing = relic.price - data.shardsBalance;

    const embed = new EmbedBuilder()
        .setColor(rarity.color)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle(`${rarity.emoji} ${relic.name}`)
        .setDescription('Le Saint-Cochon vous la dévoilera une fois achetée.')
        .addFields(
            { name: 'Rareté', value: `${rarity.emoji} ${rarity.label}`, inline: true },
            { name: 'Prix', value: `${shards(relic.price)}${relic.isArchive ? ' 📦' : ''}`, inline: true },
            {
                name: 'Vos éclats',
                value: missing > 0 ? `${shards(data.shardsBalance)} · il vous en manque ${missing}` : shards(data.shardsBalance),
                inline: true,
            },
        );
    if (relic.isArchive) embed.setFooter({ text: archiveNote(data) });

    const rows: ShopRow[] = [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
                .setCustomId(SHOP_CONFIRM_ID)
                .setLabel(`Acheter · ${relic.price} 💎`)
                .setStyle(ButtonStyle.Success)
                .setDisabled(missing > 0),
            new ButtonBuilder().setCustomId(SHOP_BACK_ID).setLabel(`↩ ${rarity.label}`).setStyle(ButtonStyle.Secondary),
        ),
    ];
    return { embed, rows };
}

// Embed and components for the current state of the shop message.
export function buildShopView(user: User, data: ShopAvailableResponse, state: ShopViewState) {
    let view;
    if (state.view === 'confirm') {
        const relic = data.relics.find((r) => r.id === state.relicId);
        view = relic ? buildConfirmView(user, data, relic) : buildListView(user, data, state.rarity);
    }
    else if (state.view === 'list' || state.view === 'purchased') {
        view = buildListView(user, data, state.rarity);
    }
    else {
        view = buildRaritiesView(user, data);
    }
    return { content: '', embeds: [view.embed], components: view.rows };
}

// Where the back button leads from a given state.
export function previousShopState(state: ShopViewState): ShopViewState {
    return state.view === 'rarities' || state.view === 'list' ? { view: 'rarities' } : { view: 'list', rarity: state.rarity };
}

/* ---- Purchase (the relic is revealed, like a pull) ---- */

export function buildShopPurchaseView(user: User, result: PurchaseResult) {
    const embed = new EmbedBuilder()
        .setColor(result.newMilestones.length > 0 ? MILESTONE_COLOR : result.rarityColor)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle(`${result.rarityEmoji} ${result.name}`)
        .setDescription([result.description, result.flavorText].filter(Boolean).join('\n\n'))
        .addFields(
            { name: result.rarityLabel, value: '✨ Nouvelle relique !', inline: true },
            { name: 'Prix payé', value: shards(result.price), inline: true },
            { name: 'Éclats restants', value: shards(result.shardsBalance), inline: true },
        );
    if (result.pointsGained > 0) embed.addFields({ name: 'Points', value: `🏅 +${result.pointsGained}`, inline: true });
    if (result.newMilestones.length > 0) {
        embed.addFields({
            name: '🏆 Jalon débloqué',
            value: result.newMilestones
                .map((key) => `Porcavaliers ${key.split('_')[1]}/${result.porcavaliers.total}`)
                .join('\n'),
        });
    }
    if (result.imageUrl) embed.setImage(result.imageUrl);

    return { content: '', embeds: [embed], components: [backButton('Retour à la boutique')] };
}
