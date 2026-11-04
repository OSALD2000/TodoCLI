import { Command } from "../model/Comand";
import { fail } from "./fail";

const names = new Set(["--create", "--show", "--add", "--delete", "--done", "--hide",
    "--ignore", "--reset", "--help", "--version", "--block", "--reopen"]);
const aliases: Record<string, string> = { "-h": "--help", "-r": "--reset" };

export const create_commands = (args: string[]): { commands: Command[]; json: boolean } => {
    const commands: Command[] = [];
    let json = false;
    const valueAt = (index: number): string => {
        const value = args[index];
        if (!value || (value.startsWith("-") && !/^-\d+$/.test(value))) fail(`Missing value before ${value ?? "end of command"}.`);
        return value;
    };

    for (let i = 0; i < args.length; i++) {
        const token = aliases[args[i]] ?? args[i];
        if (token === "--json") { json = true; continue; }
        if (names.has(token)) {
            const command: Command = { name: token };
            if (token === "--add") {
                const parts: string[] = [];
                while (i + 1 < args.length) {
                    if (args[i + 1] === "--") { parts.push(...args.slice(i + 2)); i = args.length; break; }
                    if (args[i + 1].startsWith("-")) break;
                    parts.push(args[++i]);
                }
                command.value = parts.join(" ").trim();
                if (command.value.length < 2) fail("Todo text needs at least 2 characters. Use --add -- for literal option names.");
            } else if (["--done", "--delete", "--hide", "--block", "--reopen"].includes(token)) {
                if (token === "--delete" && args[i + 1] === "-d") { command.option = "done"; i++; }
                command.value = valueAt(++i);
            }
            commands.push(command);
            continue;
        }

        const current = commands.at(-1);
        const view: Record<string, string> = { "--open": "open", "--blocked": "blocked", "-d": "done", "-hidden": "hidden" };
        if (current?.name === "--show" && view[token] && !current.option) current.option = view[token];
        else if (current?.name === "--create" && token === "-ig" && !current.option) current.option = "ignore";
        else if (current?.name === "--ignore" && token === "-n" && !current.option) current.option = "unignore";
        else if (current?.name === "--block" && token === "--reason" && !current.reason) current.reason = valueAt(++i).trim();
        else if (current?.name === "--block" && token === "--next" && !current.nextAction) current.nextAction = valueAt(++i).trim();
        else fail(`Unexpected argument: ${args[i]}. Run todo-cli --help.`);
    }
    for (const command of commands) {
        if (command.name === "--block" && (!command.reason || !command.nextAction)) fail("--block requires --reason and --next.");
    }
    if (!commands.length) commands.push({ name: "--help" });
    return { commands, json };
};
