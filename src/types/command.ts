import type {
    AutocompleteInteraction,
    ChatInputCommandInteraction,
    MessageComponentInteraction,
    SlashCommandBuilder,
    SlashCommandOptionsOnlyBuilder,
} from 'discord.js';

export interface Command {
    data: SlashCommandBuilder | SlashCommandOptionsOnlyBuilder;
    execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
    // Suggestions for the options declared with setAutocomplete(true).
    autocomplete?: (interaction: AutocompleteInteraction) => Promise<void>;
    // Persistent components: every customId starting with this prefix is routed to
    // handleComponent by interactionCreate, so they keep working after a restart.
    componentPrefix?: string;
    handleComponent?: (interaction: MessageComponentInteraction) => Promise<void>;
}

export const isCommand = (obj: unknown): obj is Command => {
    return obj !== null && typeof obj === 'object' && 'data' in obj && 'execute' in obj;
};
