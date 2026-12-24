const AGENT_FOLDERS = [".claude/worktrees", ".claude/cache"]

/**
 * Vite `server.watch.ignored` patterns for the agent folders directly under
 * `root`. Anchored to the root because a worktree itself sits under
 * `.claude/worktrees/`, where a `**`-led pattern would match its every file.
 */
export function agentFolderIgnores(root: string): Array<string> {
  // Glob characters are quoted as one-character classes: chokidar turns every
  // backslash in a pattern into `/`, so a backslash escape would not survive.
  const literalRoot = root
    .replaceAll("\\", "/")
    .replace(/[()[\]{}*?|!+@]/g, "[$&]")
  return AGENT_FOLDERS.map((folder) => `${literalRoot}/${folder}/**`)
}
