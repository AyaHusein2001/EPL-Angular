/**
 * The picture of a team's crest in `public/crests`, named after the team: "Tala'ea El Gaish" has
 * `talaea-el-gaish.webp`. The seed test checks that every seeded team has one.
 *
 * JSON Server serves `public` too, so a folder there must not share its name with an API route.
 */
export function crestPath(teamName: string): string {
  const name = teamName
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  return `crests/${name}.webp`;
}
