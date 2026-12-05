import { Events, MessageFlags, type Interaction } from 'discord.js';
import type { Event } from '../types/event.js';

const ERROR_MESSAGE = '⚠️ L\'autel du Saint-Cochon est plongé dans les ténèbres. Réessayez plus tard.';

async function reportError(interaction: Interaction, error: unknown): Promise<void> {
    console.error(error);
    if (!interaction.isRepliable()) return;

    const payload = { content: ERROR_MESSAGE, flags: MessageFlags.Ephemeral } as const;
    if (interaction.replied || interaction.deferred) await interaction.followUp(payload).catch(() => undefined);
    else await interaction.reply(payload).catch(() => undefined);
}

export default {
    name: Events.InteractionCreate,
    async execute(interaction) {
        const { commands } = interaction.client;

        /* ---- Autocomplete ---- */
        if (interaction.isAutocomplete()) {
            const command = commands.get(interaction.commandName);
            await command?.autocomplete?.(interaction).catch((error: unknown) => console.error(error));
            return;
        }

        /* ---- Persistent components ---- */
        // Components without a matching prefix belong to a message collector: leave them alone
        if (interaction.isMessageComponent()) {
            const command = commands.find(
                (c) => c.componentPrefix !== undefined && interaction.customId.startsWith(c.componentPrefix),
            );
            if (!command?.handleComponent) return;

            try {
                await command.handleComponent(interaction);
            }
            catch (error) {
                await reportError(interaction, error);
            }
            return;
        }

        /* ---- Slash commands ---- */
        if (!interaction.isChatInputCommand()) return;

        const command = commands.get(interaction.commandName);
        if (!command) {
            console.error(`No command matching ${interaction.commandName} was found.`);
            return;
        }

        try {
            await command.execute(interaction);
        }
        catch (error) {
            await reportError(interaction, error);
        }
    },
} satisfies Event<Events.InteractionCreate>;
