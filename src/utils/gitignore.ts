import * as fs from "fs";
import path from "path";

export const findGitRoot = (dir: string): string | null => {
    if (fs.existsSync(path.join(dir, ".git"))) return dir;
    const parent = path.dirname(dir);
    return parent === dir ? null : findGitRoot(parent);
};
