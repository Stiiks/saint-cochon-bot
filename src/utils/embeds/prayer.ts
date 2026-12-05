import { EmbedBuilder, type User } from 'discord.js';
import type { PrayResponse } from '../../types/gacha/index.js';

const toUnix = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

export function buildPrayerEmbed(user: User, res: PrayResponse): EmbedBuilder {
    const { outcome } = res;
    return new EmbedBuilder()
        .setColor(outcome.color)
        .setAuthor({ name: user.displayName, iconURL: user.displayAvatarURL() })
        .setTitle(`${outcome.emoji} ${outcome.label}`)
        .setThumbnail(user.displayAvatarURL({ size: 256 }))
        .setDescription(outcome.quote)
        .addFields(
            { name: 'Ferveurs reçues', value: `+${res.favorsGained} 🐷`, inline: true },
            { name: 'Réserve de ferveurs', value: `🐽 \`${res.favorsBalance}\``, inline: true },
            { name: 'Prochaine prière', value: `<t:${toUnix(res.nextPrayerAt)}:R>`, inline: true },
        )
        .setFooter({ text: 'Dépensez vos ferveurs avec /offrande pour recevoir les faveurs du Saint-Cochon !' });
}
