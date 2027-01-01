/**
 * better-sqlite3 ships its compiled module inside the npm package, built for
 * Node-API 10. An older Node does not refuse to load it: the process dies with
 * a segmentation fault and prints nothing. So the version is checked before
 * the first database is opened.
 */

const NODE_API = 10;

/** The first Node with Node-API 10. `engines` in package.json says the same. */
export const MIN_NODE = "22.14";

/** Throws if this Node cannot run the database module. */
export function assertNodeSupported(
  versions: { node: string; napi?: string } = process.versions,
): void {
  if (Number(versions.napi) >= NODE_API) return;
  throw new Error(
    `Memoria needs Node ${MIN_NODE} or newer, and this is Node ${versions.node}. ` +
      `Update Node, then start Memoria again.`,
  );
}

/** Says what to do when the database module does not load; undefined for any other error. */
export function nativeModuleError(err: any): Error | undefined {
  if (err?.code !== "MODULE_NOT_FOUND" && err?.code !== "ERR_DLOPEN_FAILED") return undefined;
  return new Error(
    `Failed to load the better-sqlite3 native module. It is included for Linux ` +
      `(glibc 2.34 or newer, or musl), macOS and Windows, on x64 and arm64. ` +
      `If this computer is one of those, the install is incomplete: install Memoria again.\n` +
      `Original error: ${err.message}`,
    { cause: err },
  );
}
