export interface Release {
  version: string;
  date: string;
  intro: string[];
  changes: string[];
}

/** Reads the simple layout described at the top of CHANGELOG.md. */
function parse(markdown: string): Release[] {
  return markdown.split(/^## /m).slice(1).map((section) => {
    const [heading, ...rest] = section.split(/\r?\n/);
    const [version, date = ''] = heading.split(' - ');
    const lines = rest.map((line) => line.trim()).filter(Boolean);
    return {
      version,
      date,
      intro: lines.filter((line) => !line.startsWith('- ')),
      changes: lines.filter((line) => line.startsWith('- ')).map((line) => line.slice(2)),
    };
  });
}

export const releases = parse(__CHANGELOG__);
