import { SlashCommandBuilder } from 'discord.js';
import { gachaApi } from '../../services/gacha-api.js';
import type { Command } from '../../types/command.js';
import { buildLeaderboardEmbed } from '../../utils/gacha-embeds.js';

export default {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('Découvrez le panthéon des fidèles les plus dévoués au Saint-Cochon.'),

    async execute(interaction) {
        // Public: the ranking is meant to be shown off
        await interaction.deferReply();

        try {
            const data = await gachaApi.leaderboard(interaction.user);
            await interaction.editReply({ embeds: [buildLeaderboardEmbed(interaction.user, data)] });
        }
        catch (error) {
            console.error(error);
            await interaction.editReply('⚠️ Les parchemins sacrés sont illisibles. Le Saint-Cochon fait la sieste, réessayez plus tard.');
        }
    },
} satisfies Command;
