import { EmbedBuilder, type User } from 'discord.js';
import type { LeaderboardEntry, LeaderboardResponse } from '../../types/gacha/index.js';

const LEADERBOARD_COLOR = 0xf1c40f;
const MEDALS = ['🥇', '🥈', '🥉'];

// A mention shows the current server nickname without pinging anyone (embeds never ping).
function entryLine(entry: LeaderboardEntry, isMe: boolean): string {
    const place = entry.rank <= MEDALS.length ? MEDALS[entry.rank - 1] : `\`${String(entry.rank).padStart(2)}.\``;
    return `${place} <@${entry.discordId}> · **${entry.points}** pts${isMe ? ' 👈' : ''}`;
}

export function buildLeaderboardEmbed(user: User, data: LeaderboardResponse): EmbedBuilder {
    const embed = new EmbedBuilder()
        .setColor(LEADERBOARD_COLOR)
        .setTitle('🏆 Panthéon du Saint-Cochon');

    if (data.entries.length === 0) {
        return embed.setDescription('*Le temple est désert. Soyez le premier à y graver votre nom !*');
    }

    const lines = data.entries.map((entry) => entryLine(entry, entry.discordId === user.id));
    const meInTop = data.entries.some((entry) => entry.discordId === user.id);
    if (data.me && !meInTop) lines.push('┈┈┈', entryLine(data.me, true));

    embed.setDescription(lines.join('\n'));

    let footer = `${data.totalPlayers} fidèle(s) classé(s) · Points : nouvelles reliques et consécrations`;
    if (!data.me) footer = `Vous n'êtes pas encore classé · ${footer}`;
    return embed.setFooter({ text: footer });
}
