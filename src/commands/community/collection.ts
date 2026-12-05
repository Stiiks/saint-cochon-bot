import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { GachaApiError, gachaApi } from '../../services/gacha-api.js';
import type { Command } from '../../types/command.js';
import type { CollectionResponse } from '../../types/gacha/index.js';
import {
    COLLECTION_BACK_ID,
    COLLECTION_CONSECRATE_ID,
    COLLECTION_ID_PREFIX,
    COLLECTION_MENU_ID,
    COLLECTION_OVERVIEW,
    COLLECTION_RELIC_MENU_ID,
    buildCollectionView,
    consecrationNotice,
    type CollectionViewState,
} from '../../utils/gacha-embeds.js';

function describeCollectionError(error: unknown): string {
    if (error instanceof GachaApiError && error.code === 'PLAYER_NOT_FOUND') {
        return '🐷 Le Saint-Cochon ne vous connaît pas encore. Priez d\'abord avec `/pray` !';
    }
    console.error(error);
    return '⚠️ L\'autel du Saint-Cochon est plongé dans les ténèbres. Réessayez plus tard.';
}

// The button is disabled when the step is out of reach, so these mostly cover a stale view.
function describeConsecrationError(error: unknown): string {
    if (error instanceof GachaApiError) {
        switch (error.code) {
        case 'NOT_ENOUGH_COPIES':
            return '🐽 Il vous manque des doublons pour cette consécration.';
        case 'INSUFFICIENT_SHARDS':
            return '💸 Vous n\'avez pas assez d\'éclats de foi pour cette consécration.';
        case 'MAX_LEVEL_REACHED':
            return '✨ Cette relique est déjà Divine.';
        case 'RELIC_NOT_OWNED':
            return '🐷 Vous ne possédez plus cette relique.';
        default:
            break;
        }
    }
    return describeCollectionError(error);
}

export default {
    data: new SlashCommandBuilder()
        .setName('collection')
        .setDescription('Consultez votre collection de reliques du Saint-Cochon.')
        .addBooleanOption((option) =>
            option
                .setName('public')
                .setDescription('Montrer votre collection à tout le salon'),
        ),

    async execute(interaction) {
        // Private by default: browsing a collection should not flood the channel
        const isPublic = interaction.options.getBoolean('public') ?? false;
        await interaction.deferReply({ flags: isPublic ? undefined : MessageFlags.Ephemeral });

        let data: CollectionResponse;
        try {
            data = await gachaApi.collection(interaction.user);
        }
        catch (error) {
            await interaction.editReply(describeCollectionError(error));
            return;
        }

        // Snapshot taken when the command ran, reloaded after each consecration
        let state: CollectionViewState = { page: COLLECTION_OVERVIEW };
        await interaction.editReply(buildCollectionView(interaction.user, data, state));

        // Page menu, relic menu and back button all update this same message
        const message = await interaction.fetchReply();
        const collector = message.createMessageComponentCollector({ idle: 180_000 });

        collector.on('collect', async (component) => {
            if (!component.customId.startsWith(COLLECTION_ID_PREFIX)) return;

            if (component.user.id !== interaction.user.id) {
                await component.reply({
                    content: '🐷 Cette collection n\'est pas la vôtre. Consultez la vôtre avec `/collection` !',
                    flags: MessageFlags.Ephemeral,
                });
                return;
            }

            // Consecration: API call + reload, the message shows the outcome above the sheet
            if (component.isButton() && component.customId === COLLECTION_CONSECRATE_ID && state.relicId !== undefined) {
                await component.deferUpdate();
                let notice: string;
                try {
                    notice = consecrationNotice(await gachaApi.consecrate(interaction.user, state.relicId));
                }
                catch (error) {
                    notice = describeConsecrationError(error);
                }
                try {
                    data = await gachaApi.collection(interaction.user);
                }
                catch (error) {
                    console.error(error);
                }
                await interaction.editReply({ content: notice, ...buildCollectionView(interaction.user, data, state) });
                return;
            }

            if (component.isStringSelectMenu()) {
                const value = component.values[0];
                if (component.customId === COLLECTION_MENU_ID) {
                    // changing page closes any open detail sheet
                    state = { page: value };
                }
                else if (component.customId === COLLECTION_RELIC_MENU_ID) {
                    state = { page: state.page, relicId: Number(value) };
                }
            }
            else if (component.isButton() && component.customId === COLLECTION_BACK_ID) {
                state = { page: state.page };
            }
            else {
                return;
            }

            // Navigating clears the last consecration notice
            await component.update({ content: '', ...buildCollectionView(interaction.user, data, state) });
        });

        // editReply (not message.edit) so it also works on ephemeral messages
        collector.on('end', async () => {
            await interaction.editReply({ components: [] }).catch(() => undefined);
        });
    },
} satisfies Command;
