interface Section {
  title: string;
  changes: string[];
}

export interface Release {
  version: string;
  date: string;
  intro: string[];
  sections: Section[];
}

/** Reads the simple layout described at the top of CHANGELOG.md. */
function parse(markdown: string): Release[] {
  return markdown.split(/^## /m).slice(1).map((text) => {
    const [heading, ...rest] = text.split(/\r?\n/);
    const [version, date = ''] = heading.split(' - ');
    const release: Release = { version, date, intro: [], sections: [] };
    for (const line of rest.map((each) => each.trim()).filter(Boolean)) {
      if (line.startsWith('### ')) release.sections.push({ title: line.slice(4), changes: [] });
      else if (line.startsWith('- ')) {
        if (release.sections.length === 0) release.sections.push({ title: '', changes: [] });
        release.sections.at(-1)!.changes.push(line.slice(2));
      } else release.intro.push(line);
    }
    return release;
  });
}

export const releases = parse(__CHANGELOG__);
