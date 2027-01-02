/** Stands in for `node:test`, so that the scripted players can be run many times over. */

export const scripts: { name: string; body: () => void }[] = [];

export function test(name: string, body: () => void): void {
  scripts.push({ name, body });
}
