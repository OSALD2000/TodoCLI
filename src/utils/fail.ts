export class CliError extends Error {
    constructor(message: string, public code = "INVALID_ARGUMENT") { super(message); }
}
export const fail = (message: string, code?: string): never => { throw new CliError(message, code); };
