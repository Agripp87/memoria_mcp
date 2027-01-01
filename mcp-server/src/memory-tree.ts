/**
 * Listing and watching memories/ when a folder in it cannot be read: one put
 * there with sudo, a chmod gone wrong, a network mount that is down. A single
 * such folder used to take the whole server down. It is skipped instead, and
 * reported as unreadable: what it holds is unknown, which is not the same as
 * deleted.
 */

import fs from "fs";
import path from "path";

/** Whether a file-system error means "not there", as opposed to "cannot tell". */
export function isNotFound(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | undefined)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
}

/**
 * The entries of a folder. Throws if it may not be listed, and also if it may
 * not be entered (mode 0644, as chmod -R 644 leaves it): nothing in it can be
 * opened then.
 */
function readFolder(dir: string): fs.Dirent[] {
  fs.accessSync(dir, fs.constants.X_OK);
  return fs.readdirSync(dir, { withFileTypes: true });
}

/**
 * The Markdown files under `root`, and the folders that are there but could
 * not be read. The error tells whether a folder is gone; existsSync cannot: it
 * also says "no" to a folder whose parent may not be entered, and the files in
 * it then passed for deleted.
 */
export function listTree(root: string): {
  files: string[];
  unreadable: Array<{ dir: string; error: Error }>;
} {
  const files: string[] = [];
  const unreadable: Array<{ dir: string; error: Error }> = [];
  function walk(dir: string) {
    let entries: fs.Dirent[];
    try {
      entries = readFolder(dir);
    } catch (err) {
      // Not found: deleted since its parent was listed, or no store yet.
      if (!isNotFound(err)) unreadable.push({ dir, error: err as Error });
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      // Dirents describe the entry itself: a symlink is neither a directory
      // nor a file here, so linked folders and files are both skipped.
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".md")) files.push(full);
    }
  }
  walk(root);
  return { files, unreadable };
}

/**
 * Report changes under `root` to `onChange`, as the path that changed, and
 * trouble with the watching itself to `onError`; it never throws. Returns a
 * function that stops the watching.
 *
 * macOS and Windows watch a tree natively. On Linux Node imitates that, and
 * an unreadable folder breaks the imitation where an "error" handler does not
 * help. If the folder is there from the start, Node 20 and 22 stop at it and
 * leave the folders after it unwatched, without an error. Node 24 and 26
 * throw from fs.watch() then, and when a folder loses its permission later
 * they throw out of their own event callback, which ends the process. So on
 * Linux each folder gets a watcher of its own.
 */
export function watchTree(
  root: string,
  onChange: (changed: string) => void,
  onError: (err: Error) => void,
): () => void {
  if (process.platform !== "linux") {
    let watcher: fs.FSWatcher | undefined;
    try {
      watcher = fs.watch(root, { recursive: true }, (_event, name) => {
        if (name) onChange(path.join(root, name));
      });
      watcher.on("error", onError);
    } catch (err) {
      onError(err as Error);
    }
    return () => watcher?.close();
  }

  const watched = new Map<string, { watcher: fs.FSWatcher; id: string | undefined }>();

  // Tells a folder from another one later created under its name. The inode
  // number alone does not: ext4 gives it to the next folder right away.
  const folderId = (dir: string): string | undefined => {
    const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
    return stat?.isDirectory() ? `${stat.ino}:${stat.birthtimeMs}` : undefined;
  };

  /** Stop watching `dir` and everything below it. */
  const unwatch = (dir: string): void => {
    for (const [folder, { watcher }] of watched) {
      if (folder !== dir && !folder.startsWith(dir + path.sep)) continue;
      watcher.close();
      watched.delete(folder);
    }
  };

  /** Watch `dir` and everything below it, as far as that is not watched yet. */
  const watchFolder = (dir: string, report: boolean): void => {
    let entries: fs.Dirent[];
    try {
      const id = folderId(dir);
      const known = watched.get(dir);
      if (!known || known.id !== id) {
        unwatch(dir);
        // Watched before it is listed, so that a file added in between is seen.
        const watcher = fs.watch(dir, (_event, name) => onEvent(dir, name));
        watcher.on("error", onError);
        watched.set(dir, { watcher, id });
      }
      entries = readFolder(dir);
    } catch (err) {
      if (!isNotFound(err)) onError(err as Error);
      return; // tried again at the next event about the folder, such as a chmod
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) watchFolder(full, report);
      else if (report) onChange(full);
    }
  };

  const onEvent = (dir: string, name: string | null): void => {
    if (!name) return;
    const full = path.join(dir, name);
    onChange(full);
    let isFolder: boolean;
    try {
      isFolder = folderId(full) !== undefined;
    } catch {
      return; // `dir` cannot be entered now; that it can again is an event as well
    }
    // The folder is new or was moved here, or its permissions changed: what is
    // in it may not have been seen yet.
    if (isFolder) watchFolder(full, true);
    else if (watched.has(full)) unwatch(full); // moved away or deleted
  };

  watchFolder(root, false);
  return () => unwatch(root);
}
