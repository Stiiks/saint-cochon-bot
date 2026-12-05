import {
    MessageFlags,
    SlashCommandBuilder,
    type ButtonInteraction,
    type Message,
    type StringSelectMenuInteraction,
} from 'discord.js';
import { GachaApiError, gachaApi } from '../../services/gacha-api.js';
import type { Command } from '../../types/command.js';
import type { GachaErrorCode, TradeCandidatesResponse, TradeResponseOptions } from '../../types/gacha/index.js';
import {
    TRADE_ID_PREFIX,
    buildGiveMenu,
    buildTradeCandidatesEmbed,
    buildTradeCompletedEmbed,
    buildTradeOfferButtons,
    buildTradeOfferEmbed,
    buildTradeOptionsEmbed,
    buildWantedMenu,
    markOfferClosed,
} from '../../utils/gacha-embeds.js';

// Flow, every step being a persistent component (works after a bot restart):
//  /trade relique  -> ephemeral menu of wanted relics       (trade:wanted:<offeredRelicId>)
//  menu submitted  -> public offer with Accept / Withdraw   (trade:accept:<id>, trade:cancel:<id>)
//  Accept          -> ephemeral menu of relics to give      (trade:give:<id>:<offerMessageId>)
//  relic chosen    -> offer message closed + NEW public message announcing the trade

type Overrides = Partial<Record<GachaErrorCode, string>>;

function describeTradeError(error: unknown, overrides: Overrides = {}): string {
    if (error instanceof GachaApiError && error.code !== 'UNREACHABLE' && error.code !== 'UNKNOWN') {
        const override = overrides[error.code];
        if (override) return override;

        switch (error.code) {
        case 'PLAYER_NOT_FOUND':
            return '🐷 Le Saint-Cochon ne vous connaît pas encore. Priez d\'abord avec `/pray` !';
        case 'NOT_A_DUPLICATE':
            return '🐷 Vous ne pouvez échanger qu\'une relique que vous possédez en doublon.';
        case 'ALREADY_OWNED':
            return '🐷 Vous possédez déjà cette relique : l\'échange ne vous apporterait rien.';
        case 'INSUFFICIENT_SHARDS':
            return '💸 Vous n\'avez pas assez d\'éclats pour payer les frais de l\'échange.';
        case 'TRADE_LIMIT_REACHED':
            return error.retryAt
                ? `🐷 Vous avez déjà échangé aujourd'hui. Prochain échange <t:${Math.floor(error.retryAt.getTime() / 1000)}:R>.`
                : '🐷 Vous avez déjà échangé aujourd\'hui. Revenez demain !';
        case 'TRADE_TOO_MANY_PENDING':
            return '🐷 Vous avez déjà 3 offres en attente. Retirez-en une ou attendez minuit.';
        case 'TRADE_NOT_FOUND':
            return '🐷 Cet échange n\'existe pas.';
        case 'TRADE_CLOSED':
            return '🐷 Cet échange est déjà conclu ou a été retiré.';
        case 'TRADE_EXPIRED':
            return '⌛ Cette offre a expiré.';
        case 'TRADE_UNAVAILABLE':
            return '🐷 L\'auteur de l\'offre ne peut plus l\'honorer (relique, éclats ou échange déjà fait aujourd\'hui).';
        case 'TRADE_INVALID':
            return '🐷 Cette sélection n\'est pas valide pour cet échange.';
        case 'FORBIDDEN':
            return '🐷 Vous ne pouvez pas faire ça sur cet échange.';
        }
    }
    console.error(error);
    return '⚠️ L\'autel du Saint-Cochon est plongé dans les ténèbres. Réessayez plus tard.';
}

// The offer can no longer be used: show it and remove its buttons.
async function closeOfferMessage(message: Message | null | undefined, error: unknown): Promise<void> {
    if (!message || !(error instanceof GachaApiError)) return;

    const notes: Partial<Record<GachaErrorCode, string>> = {
        TRADE_CLOSED: 'Offre close',
        TRADE_EXPIRED: 'Offre expirée',
        TRADE_NOT_FOUND: 'Offre introuvable',
    };
    const note = notes[error.code as GachaErrorCode];
    if (!note) return;

    await message
        .edit({ embeds: [markOfferClosed(message.embeds[0]?.toJSON(), note)], components: [] })
        .catch(() => undefined);
}

/* ---- Step 2: the initiator picks the wanted relics ---- */

async function publishOffer(select: StringSelectMenuInteraction, offeredRelicId: number): Promise<void> {
    await select.deferUpdate();

    try {
        const trade = await gachaApi.trade.create(select.user, offeredRelicId, select.values.map(Number));
        await select.editReply({ content: `✅ Offre #${trade.id} publiée.`, embeds: [], components: [] });
        // Public message: anyone in the channel can answer it
        await select.followUp({ embeds: [buildTradeOfferEmbed(trade)], components: [buildTradeOfferButtons(trade.id)] });
    }
    catch (error) {
        await select.editReply({ content: describeTradeError(error), embeds: [], components: [] });
    }
}

/* ---- Step 3: someone clicks Accept ---- */

async function showGiveOptions(button: ButtonInteraction, tradeId: number): Promise<void> {
    await button.deferReply({ flags: MessageFlags.Ephemeral });

    let options: TradeResponseOptions;
    try {
        options = await gachaApi.trade.options(button.user, tradeId);
    }
    catch (error) {
        await closeOfferMessage(button.message, error);
        await button.editReply(
            describeTradeError(error, { FORBIDDEN: '🐷 Vous ne pouvez pas accepter votre propre offre.' }),
        );
        return;
    }

    if (options.givable.length === 0) {
        await button.editReply('🐷 Vous ne possédez aucune des reliques demandées en doublon.');
        return;
    }

    await button.editReply({
        embeds: [buildTradeOptionsEmbed(options)],
        components: [buildGiveMenu(options, button.message.id)],
    });
}

/* ---- Step 4: the respondent picks the relic to give ---- */

async function completeTrade(select: StringSelectMenuInteraction, tradeId: number, offerMessageId: string): Promise<void> {
    await select.deferUpdate();

    const channel = select.channel;
    const offerMessage = channel && 'messages' in channel
        ? await channel.messages.fetch(offerMessageId).catch(() => null)
        : null;

    try {
        const result = await gachaApi.trade.accept(select.user, tradeId, Number(select.values[0]));
        await select.editReply({ content: '✅ Échange conclu !', embeds: [], components: [] });

        // The offer shows its final state, the completion is announced in a NEW message
        await offerMessage?.edit({ embeds: [buildTradeOfferEmbed(result.trade)], components: [] }).catch(() => undefined);
        const players = [result.initiator.discordId, result.respondent.discordId];
        await select.followUp({
            content: players.map((id) => `<@${id}>`).join(' '),
            embeds: [buildTradeCompletedEmbed(result)],
            allowedMentions: { users: players },
        });
    }
    catch (error) {
        await closeOfferMessage(offerMessage, error);
        await select.editReply({ content: describeTradeError(error), embeds: [], components: [] });
    }
}

/* ---- Withdraw ---- */

async function withdrawOffer(button: ButtonInteraction, tradeId: number): Promise<void> {
    await button.deferReply({ flags: MessageFlags.Ephemeral });

    try {
        const trade = await gachaApi.trade.cancel(button.user, tradeId);
        await button.message.edit({ embeds: [buildTradeOfferEmbed(trade)], components: [] });
        await button.editReply('✅ Offre retirée.');
    }
    catch (error) {
        await closeOfferMessage(button.message, error);
        await button.editReply(
            describeTradeError(error, { FORBIDDEN: '🐷 Seul l\'auteur de l\'offre peut la retirer.' }),
        );
    }
}

export default {
    data: new SlashCommandBuilder()
        .setName('trade')
        .setDescription('Proposez un de vos doublons contre une relique de même rareté, nouvelle ou à consacrer.')
        .addIntegerOption((option) =>
            option
                .setName('relique')
                .setDescription('Le doublon que vous proposez')
                .setRequired(true)
                .setAutocomplete(true),
        ),

    componentPrefix: TRADE_ID_PREFIX,

    // Step 1: pick the duplicate to offer
    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let data: TradeCandidatesResponse;
        try {
            data = await gachaApi.trade.candidates(interaction.user, interaction.options.getInteger('relique', true));
        }
        catch (error) {
            await interaction.editReply(
                describeTradeError(error, {
                    TRADE_INVALID: '🐷 Aucune autre relique de cette rareté ne peut être demandée en échange.',
                }),
            );
            return;
        }

        await interaction.editReply({
            embeds: [buildTradeCandidatesEmbed(interaction.user, data)],
            components: [buildWantedMenu(data)],
        });
    },

    // Suggests the player's duplicates, rarest first
    async autocomplete(interaction) {
        const search = interaction.options.getFocused().toLowerCase();

        try {
            const collection = await gachaApi.collection(interaction.user);
            const emojiByRarity = new Map(collection.rarities.map((r) => [r.key, r.emoji]));

            const choices = collection.relics
                .filter((r) => r.quantity > 1 && r.name.toLowerCase().includes(search))
                .reverse()
                .slice(0, 25)
                .map((r) => ({
                    name: `${emojiByRarity.get(r.rarityKey) ?? ''} ${r.name} · ${r.quantity - 1} doublon(s)`,
                    value: r.id,
                }));
            await interaction.respond(choices);
        }
        catch {
            await interaction.respond([]);
        }
    },

    async handleComponent(interaction) {
        const [, action, id, extra] = interaction.customId.split(':');
        const numericId = Number(id);

        if (action === 'wanted' && interaction.isStringSelectMenu()) await publishOffer(interaction, numericId);
        else if (action === 'accept' && interaction.isButton()) await showGiveOptions(interaction, numericId);
        else if (action === 'give' && interaction.isStringSelectMenu()) await completeTrade(interaction, numericId, extra);
        else if (action === 'cancel' && interaction.isButton()) await withdrawOffer(interaction, numericId);
    },
} satisfies Command;
