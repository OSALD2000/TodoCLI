#!/usr/bin/env node
import { create_commands } from "./utils/create_commands";
import { executeCommands, printResults } from "./utils/command_executer";
import { CliError } from "./utils/fail";

const args = process.argv.slice(2);
const literal = args.indexOf("--");
const json = (literal < 0 ? args : args.slice(0, literal)).includes("--json");
try {
    const request = create_commands(args);
    const results = executeCommands(request.commands);
    if (request.json) console.log(JSON.stringify({ results }));
    else printResults(results);
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = error instanceof CliError ? error.code : "IO_ERROR";
    console.error(json ? JSON.stringify({ error: { code, message } }) : `Error: ${message}`);
    process.exitCode = 1;
}
