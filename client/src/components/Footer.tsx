import { releases } from '../lib/changelog';
import FooterDialog from './FooterDialog';
import InlineMarkdown from './InlineMarkdown';
import { LogoWithEye } from './Logo';
import UpdateCheck from './UpdateCheck';

/** The year is that of the first release, so it stays as it is. */
const COPYRIGHT = `© 2026 ${__APP_AUTHOR__}`;

// The dates are days without a time, so read them as such everywhere
const day = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });

export default function Footer() {
  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-line px-5 text-xs text-muted">
      <span className="tabular-nums select-text">Version {__APP_VERSION__}<span className="mx-2" aria-hidden>·</span>{COPYRIGHT}</span>

      <div className="flex gap-4">
        <FooterDialog label="Changelog" className="w-[28rem]">
          {(titleId) => (
            <>
              <h2 id={titleId} className="px-6 pt-5 pb-2 text-base font-semibold">Changelog</h2>
              {/* Focusable, so the keyboard can scroll it */}
              <div tabIndex={0} className="max-h-[min(26rem,calc(100vh-12rem))] space-y-6 overflow-y-auto px-6 py-1 -outline-offset-2 select-text">
                {releases.map(({ version, date, intro, sections }) => (
                  <section key={version}>
                    <h3 className="flex items-baseline justify-between gap-4">
                      <span className="font-semibold tabular-nums">Version {version}</span>
                      {date && <time dateTime={date} className="text-xs text-muted">{day.format(new Date(date))}</time>}
                    </h3>
                    {intro.map((line) => <p key={line} className="mt-1 text-muted"><InlineMarkdown text={line} /></p>)}
                    {sections.map(({ title, changes }) => (
                      <div key={title} className="mt-4">
                        {title && <h4 className="font-semibold">{title}</h4>}
                        <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-muted">
                          {changes.map((change) => <li key={change}><InlineMarkdown text={change} /></li>)}
                        </ul>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
            </>
          )}
        </FooterDialog>

        <FooterDialog label="About" className="w-80">
          {(titleId) => (
            <div className="flex flex-col items-center px-8 pt-8 text-center">
              <div className="flex size-16 items-center justify-center rounded-2xl bg-[#1f1f1f] text-white ring-1 ring-white/20 ring-inset">
                <LogoWithEye className="h-11" />
              </div>
              <h2 id={titleId} className="mt-3 text-xl font-semibold">Rawsner</h2>
              <p className="text-muted tabular-nums select-text">Version {__APP_VERSION__}</p>
              <p className="mt-4">Converts camera raw, JPEG, PNG and WebP photos, with cropping, rotating and resizing.</p>
              <p className="mt-4 text-muted">{COPYRIGHT}</p>
              <UpdateCheck />
            </div>
          )}
        </FooterDialog>
      </div>
    </footer>
  );
}
