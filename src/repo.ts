/** Turns the many ways npm packages write a GitHub address into `owner/name`. */
export function parseGitHubRepo(url: string): string | undefined {
  const match =
    /^(?:github:|(?:git\+)?(?:https?|git|ssh):\/\/(?:[^@/]+@)?(?:www\.)?github\.com[/:]|git@github\.com:)([\w.-]+)\/([\w.-]+)/i.exec(
      url,
    );
  const [, owner, name] = match ?? [];
  if (!owner || !name) return undefined;
  return `${owner}/${name.replace(/\.git$/, '')}`;
}
