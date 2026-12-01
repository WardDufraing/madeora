import { readdirSync, readFileSync, statSync } from "node:fs";
import { colourNames } from "@madeora/design-tokens";
import { describe, expect, it } from "vitest";

/**
 * Tailwind's colour palette is removed, so a utility such as `bg-surface-sunken` that names no
 * token compiles to nothing and the element silently loses its colour (this hid every dark-mode
 * progress track). Every colour utility in the sources must name a defined token.
 */

const root = `${process.cwd()}/src`;
const known = new Set(colourNames());
// Colour-bearing utilities that take a token name (`bg-accent`, `border-line`, `stroke-track`…).
// Only token-shaped suffixes are checked, so size/width utilities such as `text-body`, `border-2`
// or `ring-offset-2` are not mistaken for colours.
const PREFIX =
  "(?:bg|text|border|ring|fill|stroke|divide|outline|decoration|placeholder|accent|caret)";
const tokenLike =
  /^(?:white|black|gray|grey|slate|zinc|neutral|red|green|blue|yellow|orange|purple|brand|surface|fg|line|accent|focus|overlay|priority|on|success|warning|danger|info|track)(?:-[a-z0-9]+)*$/;
const classPattern = new RegExp(
  `(?<![\\w:-])(?:[a-z-]+:)*${PREFIX}-([a-z]+(?:-[a-z0-9]+)*)(?:/\\d+)?(?![\\w-])`,
  "g",
);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("colour utilities", () => {
  it("recognises a utility that names no token", () => {
    const find = (source: string) =>
      [...source.matchAll(classPattern)].filter(
        (m) => tokenLike.test(m[1] ?? "") && !known.has(m[1] ?? ""),
      );
    expect(find('className="bg-surface-missing md:text-gray-500 bg-white"')).toHaveLength(3);
    expect(find('className="bg-surface-sunken text-fg-muted border-line"')).toHaveLength(0);
  });

  it("only name colour tokens that exist", () => {
    const unknown: string[] = [];
    for (const file of files(root)) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(classPattern)) {
        const name = match[1] ?? "";
        if (!tokenLike.test(name) || known.has(name)) continue;
        // Utilities that only share a prefix with a token (`text-accent-foo`) are reported too.
        unknown.push(`${file.slice(root.length + 1)}: ${match[0]}`);
      }
    }
    expect([...new Set(unknown)]).toEqual([]);
  });
});
