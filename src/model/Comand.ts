export type View = "all" | "open" | "blocked" | "done" | "hidden";

export interface Command {
    name: string;
    value?: string;
    option?: string;
    reason?: string;
    nextAction?: string;
}
