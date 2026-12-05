import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { GachaApiError, gachaApi } from '../../services/gacha-api.js';
import type { Command } from '../../types/command.js';
import type { RarityKey, ShopAvailableResponse } from '../../types/gacha/index.js';
import {
    SHOP_BACK_ID,
    SHOP_CONFIRM_ID,
    SHOP_ID_PREFIX,
    SHOP_LIST_ID,
    SHOP_RARITY_ID,
    buildShopPurchaseView,
    buildShopView,
    previousShopState,
    type ShopViewState,
} from '../../utils/gacha-embeds.js';

function describeShopError(error: unknown): string {
    if (error instanceof GachaApiError) {
        switch (error.code) {
        case 'PLAYER_NOT_FOUND':
            return '🐷 Le Saint-Cochon ne vous connaît pas encore. Priez d\'abord avec `/pray` !';
        case 'INSUFFICIENT_SHARDS':
            return '💸 Vous n\'avez pas assez d\'éclats pour cet achat. Continuez à prier !';
        case 'ALREADY_OWNED':
            return '🐷 Vous possédez déjà cette relique.';
        case 'RELIC_NOT_FOUND':
            return '🐷 Cette relique n\'est plus en vente.';
        }
    }
    console.error(error);
    return '⚠️ L\'autel du Saint-Cochon est plongé dans les ténèbres. Réessayez plus tard.';
}

export default {
    data: new SlashCommandBuilder()
        .setName('shop')
        .setDescription('Achetez les reliques qui vous manquent avec vos éclats.'),

    async execute(interaction) {
        // Personal view: only the buyer sees it
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let data: ShopAvailableResponse;
        try {
            data = await gachaApi.shop.available(interaction.user);
        }
        catch (error) {
            await interaction.editReply(describeShopError(error));
            return;
        }

        let state: ShopViewState = { view: 'rarities' };
        await interaction.editReply(buildShopView(interaction.user, data, state));

        // Every step updates this same message
        const message = await interaction.fetchReply();
        const collector = message.createMessageComponentCollector({ idle: 300_000 });

        collector.on('collect', async (component) => {
            if (!component.customId.startsWith(SHOP_ID_PREFIX)) return;

            if (component.user.id !== interaction.user.id) {
                await component.reply({
                    content: '🐷 Ce n\'est pas votre boutique. Ouvrez la vôtre avec `/shop` !',
                    flags: MessageFlags.Ephemeral,
                });
                return;
            }

            if (component.isStringSelectMenu() && component.customId === SHOP_RARITY_ID) {
                state = { view: 'list', rarity: component.values[0] as RarityKey };
            }
            else if (component.isStringSelectMenu() && component.customId === SHOP_LIST_ID && state.view !== 'rarities') {
                state = { view: 'confirm', rarity: state.rarity, relicId: Number(component.values[0]) };
            }
            else if (component.isButton() && component.customId === SHOP_BACK_ID) {
                state = previousShopState(state);
            }
            else if (component.isButton() && component.customId === SHOP_CONFIRM_ID && state.view === 'confirm') {
                await component.deferUpdate();
                try {
                    const result = await gachaApi.shop.purchase(interaction.user, state.relicId);
                    // Reload the listing: the bought relic leaves it and the balance changed
                    data = await gachaApi.shop.available(interaction.user);
                    state = { view: 'purchased', rarity: state.rarity };
                    await interaction.editReply(buildShopPurchaseView(interaction.user, result));
                }
                catch (error) {
                    await interaction.editReply({ content: describeShopError(error), embeds: [], components: [] });
                    collector.stop('error');
                }
                return;
            }
            else {
                return;
            }

            await component.update(buildShopView(interaction.user, data, state));
        });

        // editReply (not message.edit) so it also works on ephemeral messages
        collector.on('end', async (_, reason) => {
            if (reason === 'error') return;
            await interaction.editReply({ components: [] }).catch(() => undefined);
        });
    },
} satisfies Command;
