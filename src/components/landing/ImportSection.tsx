import { Link } from 'react-router-dom';
import { ArrowRight, Check, FileText } from 'lucide-react';
import { analyticsHelpers } from '../../utils/analytics';
import { useI18n } from '../../context/I18nContext';
import { useLandingStrings } from './strings';
import { useRevealOnScroll } from './useRevealOnScroll';

const FORMATS = ['OFX', 'CSV', 'XLSX', 'ODS', 'QIF', 'CAMT.053', 'MT940'];

/** Landing: statement import, with a static preview of the import screen. */
const ImportSection = ({ loggedIn }: { loggedIn: boolean }) => {
  const s = useLandingStrings();
  const { locale } = useI18n();
  const money = (n: number) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'always' }).format(n);
  const { ref, visible } = useRevealOnScroll<HTMLElement>('import');
  const reveal = (extra = '') => `transition-opacity duration-700 ${visible ? `opacity-100 ${extra}` : 'opacity-0'}`;

  const steps = [
    { title: s('importStep1Title'), body: s('importStep1Body') },
    { title: s('importStep2Title'), body: s('importStep2Body') },
    { title: s('importStep3Title'), body: s('importStep3Body') },
  ];

  const rows = [
    { name: s('importPreviewRow1'), cat: s('importPreviewRow1Cat'), amount: money(-412.3), isNew: true },
    { name: s('importPreviewRow2'), cat: s('importPreviewRow2Cat'), amount: money(-23.9), isNew: true },
    { name: s('importPreviewRow3'), cat: s('importPreviewRow3Cat'), amount: money(6200), isNew: true, income: true },
    { name: 'Netflix.com', cat: s('importPreviewAlready'), amount: money(-55.9), isNew: false },
  ];

  return (
    <section id="import" ref={ref} className="py-20 lg:py-24 scroll-mt-16" aria-labelledby="landing-import-title">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
        <div className={reveal('animate-fade-in-left')}>
          <p className="inline-flex items-center rounded-full bg-brand-100 dark:bg-brand-900/50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300 mb-4">
            {s('importEyebrow')}
          </p>
          <h2 id="landing-import-title" className="text-3xl lg:text-4xl !font-semibold !tracking-tight mb-4">
            {s('importTitle')}
          </h2>
          <p className="text-lg text-ink/70 dark:text-paper/70 mb-8">{s('importSubtitle')}</p>

          <ol className="space-y-5 mb-8">
            {steps.map((step, i) => (
              <li key={step.title} className="flex items-start gap-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white text-sm font-semibold tabular-nums" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="!font-semibold">{step.title}</h3>
                  <p className="text-ink/70 dark:text-paper/70">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              to={loggedIn ? '/app/import' : '/login?action=signup'}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white px-6 py-3 text-base font-medium transition-all duration-200 hover:scale-[1.03] active:scale-95 group"
              onClick={() => analyticsHelpers.logLandingCtaClicked('import', loggedIn)}
            >
              {s('importCta')}
              <ArrowRight className="h-5 w-5 group-hover:translate-x-1 rtl:rotate-180 transition-transform" aria-hidden="true" />
            </Link>
            <Link
              to="/docs#import"
              className="text-sm font-medium text-ink/70 dark:text-paper/70 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
              onClick={() => analyticsHelpers.logLandingNavClicked('docs_import')}
            >
              {s('docsFormatsTitle')}
            </Link>
          </div>
        </div>

        <div className={reveal('animate-fade-in-right')} aria-hidden="true">
          <div className="rounded-3xl bg-white dark:bg-ink-soft border border-ink/5 dark:border-white/5 shadow-xl shadow-ink/5 p-5 sm:p-6">
            <div className="flex items-center gap-3 rounded-2xl bg-paper dark:bg-ink px-4 py-3 mb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-900/50 text-brand-600 dark:text-brand-300">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{s('importPreviewFile')}</p>
                <p className="text-xs text-ink/55 dark:text-paper/55">{s('importPreviewSummary')}</p>
              </div>
              <span className="rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-semibold text-ink">OFX</span>
            </div>

            <ul className="divide-y divide-ink/5 dark:divide-white/5">
              {rows.map((row) => (
                <li key={row.name} className={`flex items-center gap-3 py-3 ${row.isNew ? '' : 'opacity-45'}`}>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${row.isNew ? 'bg-brand-600 text-white' : 'border border-ink/20 dark:border-white/20'}`}
                  >
                    {row.isNew && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{row.name}</p>
                    <span className="mt-0.5 inline-block rounded-full bg-paper dark:bg-ink px-2 py-0.5 text-[11px] font-medium text-ink/65 dark:text-paper/65">
                      {row.cat}
                    </span>
                  </div>
                  <span className={`text-sm font-semibold tabular-nums ${row.income ? 'text-emerald-600 dark:text-emerald-400' : ''}`} dir="ltr">
                    {row.amount}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {FORMATS.map((f) => (
              <li key={f} className="rounded-full border border-ink/10 dark:border-white/10 bg-white/60 dark:bg-ink-soft/60 px-3 py-1 text-xs font-semibold tracking-wide text-ink/70 dark:text-paper/70">
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default ImportSection;
