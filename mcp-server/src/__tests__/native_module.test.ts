import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { MIN_NODE, assertNodeSupported, nativeModuleError } from "../native-module.js";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const json = (name: string): any => JSON.parse(fs.readFileSync(path.join(PKG, name), "utf8"));

describe("installing without install scripts", () => {
  // npm 12 does not run the install scripts of dependencies. better-sqlite3 12
  // fetched its binary in one, so with npm 12 the server could not start.
  it("no required dependency has an install script", () => {
    const scripts = Object.entries<any>(json("package-lock.json").packages)
      .filter(([, p]) => p.hasInstallScript && !p.dev && !p.optional)
      .map(([name]) => name);
    expect(scripts).toEqual([]);
  });

  // From a lockfile, npm 10 and 11 would try to compile better-sqlite3, which
  // fails on a computer without a compiler. The plugin installs that way.
  it("installs from the lockfile run no scripts", () => {
    expect(fs.readFileSync(path.join(PKG, ".npmrc"), "utf8")).toMatch(/^ignore-scripts=true$/m);
  });
});

describe("Node version check", () => {
  // npm reads `engines` too: on an older Node, npx picks the newest release
  // that still supports it instead of one that crashes.
  it("engines names the same minimum as the check", () => {
    expect(json("package.json").engines.node).toBe(`>=${MIN_NODE}`);
  });

  it("accepts Node-API 10 and names both versions otherwise", () => {
    expect(() => assertNodeSupported()).not.toThrow();
    expect(() => assertNodeSupported({ node: "22.14.0", napi: "10" })).not.toThrow();
    expect(() => assertNodeSupported({ node: "20.20.2", napi: "9" })).toThrow(
      /needs Node 22\.14 or newer, and this is Node 20\.20\.2/,
    );
  });
});

describe("nativeModuleError", () => {
  it("explains a module that is missing or does not load", () => {
    for (const code of ["MODULE_NOT_FOUND", "ERR_DLOPEN_FAILED"]) {
      const cause = Object.assign(new Error("the original text"), { code });
      const err = nativeModuleError(cause);
      expect(err?.message).toMatch(/glibc 2\.34[\s\S]*the original text/);
      expect(err?.cause).toBe(cause);
    }
  });

  it("leaves other errors alone", () => {
    expect(nativeModuleError(new Error("disk full"))).toBeUndefined();
    expect(nativeModuleError(undefined)).toBeUndefined();
  });
});
