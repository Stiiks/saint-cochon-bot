import { setTimeout as sleep } from 'node:timers/promises';
import {
    ComponentType,
    type Message,
    MessageFlags,
    SlashCommandBuilder,
    type InteractionEditReplyOptions,
    type User,
} from 'discord.js';
import { GachaApiError, gachaApi } from '../../services/gacha-api.js';
import type { Command } from '../../types/command.js';
import type { PullQuantity, PullResponse } from '../../types/gacha/index.js';
import {
    PULL_BUTTON_PREFIX,
    bestResult,
    buildLoadingEmbed,
    buildPullButtons,
    buildPullEmbed,
} from '../../utils/gacha-embeds.js';

const parseQuantity = (raw: string): PullQuantity => (raw === 'all' ? 'all' : Number(raw));

function describePullError(error: unknown): string {
    if (error instanceof GachaApiError) {
        switch (error.code) {
        case 'PLAYER_NOT_FOUND':
            return '🐷 Le Saint-Cochon ne vous connaît pas encore. Priez d\'abord avec `/pray` !';
        case 'INSUFFICIENT_FAVORS':
            return '🐷 Vous n\'avez pas assez de ferveurs. Priez avec `/pray` pour en recevoir.';
        case 'EMPTY_POOL':
            return '🐷 L\'autel est vide pour le moment : aucune bannière n\'est active.';
        }
    }

    console.error(error);
    return '⚠️ L\'autel du Saint-Cochon est plongé dans les ténèbres. Réessayez plus tard.';
}

// One pull with the reveal animation. `edit` abstracts how the message is updated
// (slash command reply or button interaction). Returns null if the pull failed.
async function runPull(
    user: User,
    quantity: PullQuantity,
    edit: (payload: InteractionEditReplyOptions) => Promise<unknown>,
): Promise<PullResponse | null> {
    // Step 1: buttons are disabled while the pull is processed
    await edit({
        embeds: [buildLoadingEmbed('🙏 Vous déposez votre offrande sur l\'autel…')],
        components: [buildPullButtons(0, true)],
    });

    let result: PullResponse;
    try {
        // The real transaction runs while the short pause plays
        result = (await Promise.all([
            gachaApi.pull(user, quantity),
            sleep(900),
        ]))[0];
    }
    catch (error) {
        await edit({ content: describePullError(error), embeds: [], components: [] });
        return null;
    }

    // Step 2: the embed color already hints at the best rarity
    await edit({
        embeds: [buildLoadingEmbed('🐷 Le Saint-Cochon s\'agite…', bestResult(result.results).rarityColor)],
        components: [buildPullButtons(0, true)],
    });
    await sleep(1200);

    // Step 3: reveal the pull results
    await edit({
        embeds: [buildPullEmbed(user, result)],
        components: [buildPullButtons(result.favorsRemaining)],
    });

    return result;
}

// Listens for the pull buttons on ONE message. A click removes the buttons from that
// message (it stays as history) and sends the next pull as a NEW message, which gets
// its own listener. So only the latest message ever carries live buttons.
function listenForPulls(message: Message, ownerId: string) {
    const collector = message.createMessageComponentCollector({
        componentType: ComponentType.Button,
        idle: 120_000,
    });

    collector.on('collect', async (button) => {
        if (!button.customId.startsWith(PULL_BUTTON_PREFIX)) return;

        // Only the player who ran the command can use the button
        if (button.user.id !== ownerId) {
            await button.reply({
                content: '🐷 Cette offrande n\'est pas la vôtre. Lancez la vôtre avec `/offrande`',
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        // Buttons are single-use: stop listening before doing anything async
        collector.stop('used');

        try {
            const quantity = parseQuantity(button.customId.slice(PULL_BUTTON_PREFIX.length));

            // Keep the previous result visible, without its buttons
            await button.update({ components: [] });

            // The new pull goes into a new message, edited in place during the reveal
            const next = await button.followUp({
                embeds: [buildLoadingEmbed('🙏 Vous déposez votre offrande sur l\'autel…')],
                components: [buildPullButtons(0, true)],
            });
            const result = await runPull(button.user, quantity, (payload) => button.editReply({ ...payload, message: next }));
            if (result) listenForPulls(next, ownerId);
        }
        catch (error) {
            console.error(error);
        }
    });

    // Idle for too long: remove the buttons from the message
    collector.on('end', async (_, reason) => {
        if (reason === 'used') return;
        await message.edit({ components: [] }).catch(() => undefined);
    });
}

export default {
    data: new SlashCommandBuilder()
        .setName('offrande')
        .setDescription('Faites une offrande au Saint-Cochon (1 ferveur) pour recevoir une relique.')
        .addStringOption((option) =>
            option
                .setName('quantité')
                .setDescription('Nombre d\'offrandes')
                .addChoices(
                    { name: '×1', value: '1' },
                    { name: '×5', value: '5' },
                    { name: '×10', value: '10' },
                    { name: 'Tout', value: 'all' },
                ),
        ),

    async execute(interaction) {
        await interaction.deferReply();

        const raw = interaction.options.getString('quantité') ?? '1';
        const first = await runPull(interaction.user, parseQuantity(raw), (payload) => interaction.editReply(payload));
        if (!first) return;

        listenForPulls(await interaction.fetchReply(), interaction.user.id);
    },
} satisfies Command;