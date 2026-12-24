export type Release = { version: string; build: string };
export const shortBuild = (build: string) => build.startsWith("local-") ? build.slice(0, 13) : build.slice(0, 7);
export const sameRelease = (a: Release, b: Release) => a.version === b.version && a.build === b.build;
export function validRelease(value: unknown): value is Release {
  if (!value || typeof value !== "object") return false;
  const release = value as Release;
  return typeof release.version === "string" && /^\d+\.\d+\.\d+$/.test(release.version) &&
    typeof release.build === "string" && /^(?:[a-f0-9]{40}|local-[a-f0-9]{16})$/.test(release.build);
}
