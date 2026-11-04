import * as fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { fail } from "./fail";

export const atomicWrite = (file: string, content: string): void => {
    const temporary = path.join(path.dirname(file), `.todo-${randomUUID()}.tmp`);
    try {
        const fd = fs.openSync(temporary, "wx", 0o600);
        try { fs.writeFileSync(fd, content, "utf8"); fs.fsyncSync(fd); }
        finally { fs.closeSync(fd); }
        fs.renameSync(temporary, file);
    } finally { fs.rmSync(temporary, { force: true }); }
};

export const withWriterLock = <T>(operation: () => T): T => {
    const lock = path.resolve(".todo.lock");
    let fd: number;
    try { fd = fs.openSync(lock, "wx", 0o600); }
    catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") {
            fail("TodoCLI is busy (.todo.lock). Retry after the writer finishes. For an abandoned lock, verify its PID is no longer running before removing it.", "BUSY");
        }
        throw error;
    }
    try {
        fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() }));
        return operation();
    } finally { fs.closeSync(fd); fs.unlinkSync(lock); }
};
