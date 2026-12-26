/** Shows **bold**, `code` and links (as plain text) from one line of CHANGELOG.md. */
export default function InlineMarkdown({ text }: { text: string }) {
  return text.split(/(\*\*.+?\*\*|`.+?`|\[.+?\]\(.+?\))/).map((part, index) => {
    if (part.startsWith('**')) return <strong key={index} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`')) return <code key={index} className="rounded bg-well px-1 py-0.5 text-xs text-ink">{part.slice(1, -1)}</code>;
    if (part.startsWith('[')) return part.slice(1, part.indexOf(']('));
    return part;
  });
}
