/**
 * The picture of a team's crest in `public/crests`, named after the team: "Tala'ea El Gaish" has
 * `talaea-el-gaish.webp`.
 */
export function crestPath(teamName: string): string {
  const name = teamName
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  return `crests/${name}.webp`;
}
