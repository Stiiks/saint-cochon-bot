import { SlashCommandBuilder } from 'discord.js';
import { GachaApiError, gachaApi } from '../../services/gacha-api.js';
import type { Command } from '../../types/command.js';
import { buildPrayerEmbed } from '../../utils/gacha-embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('pray')
        .setDescription('Priez le Saint-Cochon et recevez sa bénédiction… ou son courroux.'),

    async execute(interaction) {
        await interaction.deferReply();

        try {
            const result = await gachaApi.pray(interaction.user);
            await interaction.editReply({ embeds: [buildPrayerEmbed(interaction.user, result)] });
        }
        catch (error) {
            if (error instanceof GachaApiError && error.code === 'ALREADY_PRAYED') {
                const when = error.retryAt
                    ? `<t:${Math.floor(error.retryAt.getTime() / 1000)}:R>`
                    : 'demain';
                await interaction.editReply(`🐷 **L'avidité est un péché !** Vous avez déjà prié. Revenez ${when}.`);
                return;
            }

            console.error(error);
            await interaction.editReply('⚠️ L\'autel du Saint-Cochon est plongé dans les ténèbres. Réessayez plus tard.');
        }
    },
} satisfies Command;
