import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    StringSelectMenuBuilder,
    type APIEmbed,
    type User,
} from 'discord.js';
import type {
    TradeAcceptResult,
    TradeCandidatesResponse,
    TradeOfferView,
    TradePartyOutcome,
    TradeRelic,
    TradeResponseOptions,
} from '../../types/gacha/index.js';
import { CONSECRATION_MAX_LEVEL, consecrationName } from './consecration.js';
import { TRADE_ACCEPT_PREFIX, TRADE_CANCEL_PREFIX, TRADE_GIVE_PREFIX, TRADE_WANTED_PREFIX } from './ids.js';

const CLOSED_COLOR = 0x7f8c8d;
const COMPLETED_COLOR = 0x2ecc71;
// Discord limit: 25 options per select menu.
const MAX_MENU_OPTIONS = 25;

const timestamp = (iso: string, style: 'R' | 'f' = 'R') => `<t:${Math.floor(new Date(iso).getTime() / 1000)}:${style}>`;
const relicLine = (emoji: string, relic: TradeRelic) => `${emoji} **${relic.name}**`;

/* ---- Creation (ephemeral) ---- */

export function buildTradeCandidatesEmbed(user: User, data: TradeCandidatesResponse): EmbedBuilder {
    return new EmbedBuilder()
        .setColor(data.rarity.color)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle('🔄 Proposer un échange')
        .setDescription(
            `Vous proposez ${relicLine(data.rarity.emoji, data.offered)} (${data.rarity.label}).\n` +
            `Choisissez jusqu'à **${Math.min(data.maxWanted, data.candidates.length)}** reliques que vous accepteriez en retour.\n` +
            '✨ manquante : points de collection · 🐽 déjà possédée : un doublon de plus pour la consacrer',
        )
        .addFields(
            { name: 'Frais', value: `💎 **${data.fee}** éclats, payés par chacun à la conclusion`, inline: true },
            { name: 'Vos éclats', value: `💎 **${data.shardsBalance}**`, inline: true },
        )
        .setFooter({ text: 'L\'offre expire à minuit. Rien n\'est prélevé tant qu\'elle n\'est pas acceptée.' });
}

export function buildWantedMenu(data: TradeCandidatesResponse): ActionRowBuilder<StringSelectMenuBuilder> {
    const options = data.candidates.slice(0, MAX_MENU_OPTIONS);
    return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`${TRADE_WANTED_PREFIX}${data.offered.id}`)
            .setPlaceholder('Reliques acceptées en échange')
            .setMinValues(1)
            .setMaxValues(Math.min(data.maxWanted, options.length))
            .addOptions(
                options.map((r) => ({
                    label: r.name,
                    value: String(r.id),
                    emoji: r.level === 0 ? '✨' : '🐽',
                    description: candidateNote(r.level),
                })),
            ),
    );
}

// What receiving this relic would bring to the initiator.
function candidateNote(level: number): string {
    if (level === 0) return 'Manquante · nouvelle relique';
    if (level >= CONSECRATION_MAX_LEVEL) return `Déjà possédée · ${consecrationName(level)}`;
    return `Déjà possédée · ${consecrationName(level)} → ${consecrationName(level + 1)}`;
}

/* ---- Public offer message ---- */

function statusField(trade: TradeOfferView): { name: string; value: string } {
    switch (trade.status) {
    case 'pending':
        return { name: 'Expire', value: timestamp(trade.expiresAt) };
    case 'completed':
        return {
            name: '✅ Échange conclu',
            value: `<@${trade.respondent?.discordId}> a donné ${relicLine(trade.rarity.emoji, trade.given!)}`,
        };
    case 'cancelled':
        return { name: '❌ Offre retirée', value: trade.closedAt ? timestamp(trade.closedAt) : '​' };
    case 'expired':
        return { name: '⌛ Offre expirée', value: timestamp(trade.expiresAt) };
    }
}

// The same embed renders every state of the offer, so the message can be edited in place.
export function buildTradeOfferEmbed(trade: TradeOfferView): EmbedBuilder {
    const { rarity } = trade;
    const color = trade.status === 'pending' ? rarity.color : trade.status === 'completed' ? COMPLETED_COLOR : CLOSED_COLOR;

    const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`🔄 Échange #${trade.id} · ${rarity.emoji} ${rarity.label}`)
        .setDescription(
            `<@${trade.initiator.discordId}> propose ${relicLine(rarity.emoji, trade.offered)} contre l'une de ces reliques :\n` +
            trade.wanted.map((r) => `• ${r.name}`).join('\n'),
        )
        .addFields(
            { name: 'Frais', value: `💎 **${trade.fee}** éclats par joueur`, inline: true },
            { ...statusField(trade), inline: true },
        );

    if (trade.offered.imageUrl) embed.setThumbnail(trade.offered.imageUrl);
    if (trade.status === 'pending') {
        embed.setFooter({ text: 'Il faut posséder la relique donnée en doublon · 1 échange par jour' });
    }
    return embed;
}

export function buildTradeOfferButtons(tradeId: number): ActionRowBuilder<ButtonBuilder> {
    return new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId(`${TRADE_ACCEPT_PREFIX}${tradeId}`)
            .setLabel('Accepter')
            .setEmoji('🤝')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`${TRADE_CANCEL_PREFIX}${tradeId}`)
            .setLabel('Retirer')
            .setStyle(ButtonStyle.Secondary),
    );
}

// When the bot only learns that an offer is closed (error on click), without its final state.
export function markOfferClosed(embed: APIEmbed | undefined, note: string): EmbedBuilder {
    return new EmbedBuilder(embed ?? {}).setColor(CLOSED_COLOR).setFooter({ text: note });
}

/* ---- Acceptance (ephemeral) ---- */

export function buildTradeOptionsEmbed(options: TradeResponseOptions): EmbedBuilder {
    const { trade } = options;
    return new EmbedBuilder()
        .setColor(trade.rarity.color)
        .setTitle(`🤝 Accepter l'échange #${trade.id}`)
        .setDescription(
            `Vous recevrez ${relicLine(trade.rarity.emoji, trade.offered)} de <@${trade.initiator.discordId}>` +
            (options.receivesNew
                ? ' ✨ nouvelle relique.\n'
                : ' 🐽 vous la possédez déjà : un doublon de plus à consacrer, sans points.\n') +
            'Choisissez la relique que vous donnez en échange (un de vos doublons).',
        )
        .addFields(
            { name: 'Frais', value: `💎 **${trade.fee}** éclats`, inline: true },
            { name: 'Vos éclats', value: `💎 **${options.shardsBalance}**`, inline: true },
        );
}

export function buildGiveMenu(
    options: TradeResponseOptions,
    offerMessageId: string,
): ActionRowBuilder<StringSelectMenuBuilder> {
    return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(`${TRADE_GIVE_PREFIX}${options.trade.id}:${offerMessageId}`)
            .setPlaceholder('Relique à donner')
            .addOptions(
                options.givable
                    .slice(0, MAX_MENU_OPTIONS)
                    .map((r) => ({ label: r.name, value: String(r.id), emoji: options.trade.rarity.emoji })),
            ),
    );
}

/* ---- Completion (new public message) ---- */

function partyLine(outcome: TradePartyOutcome, emoji: string): string {
    const parts = [
        `<@${outcome.discordId}> reçoit ${relicLine(emoji, outcome.received)} ${outcome.isNew ? '✨' : '🐽 (doublon)'}`,
    ];
    if (outcome.pointsGained > 0) parts.push(`+${outcome.pointsGained} pts`);
    for (const key of outcome.newMilestones) {
        parts.push(`🏆 Porcavaliers ${key.split('_')[1]}/${outcome.porcavaliers.total}`);
    }
    return parts.join(' · ');
}

export function buildTradeCompletedEmbed(result: TradeAcceptResult): EmbedBuilder {
    const { trade } = result;
    const embed = new EmbedBuilder()
        .setColor(COMPLETED_COLOR)
        .setTitle(`🤝 Échange #${trade.id} conclu`)
        .setDescription(
            [partyLine(result.initiator, trade.rarity.emoji), partyLine(result.respondent, trade.rarity.emoji)].join('\n'),
        )
        .setFooter({ text: `Frais : ${trade.fee} éclats chacun · Le Saint-Cochon bénit cet échange` });
    if (trade.given?.imageUrl) embed.setThumbnail(trade.given.imageUrl);
    return embed;
}
