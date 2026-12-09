import { ReactNode, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Ban, BookOpen, Check, FileUp, HelpCircle, KeyRound, Plug } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buttonClasses, Card, IconBadge } from '../components/ui';
import RectaMark from '../components/RectaMark';
import ConnectorUrlField from '../components/mcp/ConnectorUrlField';
import { useLandingStrings } from '../components/landing/strings';
import { COMMUNITY_URL } from '../constants/links';

const Section = ({ id, title, icon, children }: { id: string; title: string; icon: typeof Plug; children: ReactNode }) => (
  <section id={id} className="scroll-mt-20 space-y-4" aria-labelledby={`${id}-title`}>
    <div className="flex items-center gap-3">
      <IconBadge icon={icon} size="sm" />
      <h2 id={`${id}-title`} className="font-rounded text-2xl font-semibold text-content">{title}</h2>
    </div>
    {children}
  </section>
);

const Checklist = ({ items }: { items: string[] }) => (
  <ul className="space-y-3">
    {items.map((item) => (
      <li key={item} className="flex items-start gap-3">
        <Check className="mt-0.5 h-5 w-5 shrink-0 text-positive" aria-hidden="true" />
        <p className="text-[15px] text-content-secondary">{item}</p>
      </li>
    ))}
  </ul>
);

const H3 = ({ children }: { children: ReactNode }) => (
  <h3 className="font-rounded text-lg font-semibold text-content">{children}</h3>
);

/** /docs: public documentation for statement import, the MCP connector and common questions. */
const Docs = () => {
  const s = useLandingStrings();
  const { currentUser } = useAuth();
  const { hash } = useLocation();

  // The SPA renders after the browser tried to jump to the anchor, so scroll once it exists.
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  const toc = [
    { id: 'import', label: s('docsImportTitle') },
    { id: 'mcp', label: s('docsMcpTitle') },
    { id: 'faq', label: s('docsFaqTitle') },
  ];

  const formats = [s('docsFormatOfx'), s('docsFormatCsv'), s('docsFormatXlsx'), s('docsFormatQif'), s('docsFormatCamt')];
  const faq = [
    { q: s('docsFaq1Q'), a: s('docsFaq1A') },
    { q: s('docsFaq2Q'), a: s('docsFaq2A') },
    { q: s('docsFaq3Q'), a: s('docsFaq3A') },
    { q: s('docsFaq4Q'), a: s('docsFaq4A') },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-surface">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/15 blur-3xl" aria-hidden="true" />

      <nav className="sticky top-0 z-10 border-b border-line-subtle bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-content-secondary transition-colors hover:text-content">
            <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
            {s('docsBack')}
          </Link>
          <Link to="/" aria-label="Recta" className="mark-hover">
            <RectaMark className="h-7 w-auto text-content" />
          </Link>
        </div>
      </nav>

      <main className="relative mx-auto max-w-3xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
        <header className="space-y-4 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-on-soft">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {s('docsEyebrow')}
          </p>
          <h1 className="font-rounded text-3xl font-bold tracking-tight text-content text-balance sm:text-4xl">{s('docsTitle')}</h1>
          <p className="mx-auto max-w-xl text-lg text-content-secondary text-pretty">{s('docsLead')}</p>
        </header>

        <Card padding="lg" className="bg-surface-sunken shadow-none ring-1 ring-line-subtle">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-content-tertiary">{s('docsToc')}</h2>
          <ol className="space-y-2">
            {toc.map((item, i) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className="flex items-center gap-3 text-[15px] font-medium text-content hover:text-brand transition-colors">
                  <span className="w-5 text-content-tertiary tabular-nums">{i + 1}.</span>
                  {item.label}
                </a>
              </li>
            ))}
          </ol>
        </Card>

        <Section id="import" title={s('docsImportTitle')} icon={FileUp}>
          <p className="text-[15px] leading-relaxed text-content-secondary">{s('docsImportIntro')}</p>

          <Card padding="lg" className="space-y-4">
            <H3>{s('docsFormatsTitle')}</H3>
            <Checklist items={formats} />
            <p className="flex items-start gap-3 rounded-xl bg-surface-sunken p-3 text-sm text-content-secondary">
              <Ban className="mt-0.5 h-4 w-4 shrink-0 text-negative" aria-hidden="true" />
              {s('docsFormatsNot')}
            </p>
          </Card>

          <Card padding="lg" className="space-y-4">
            <H3>{s('docsHowTitle')}</H3>
            <Checklist items={[s('docsHow1'), s('docsHow2'), s('docsHow3'), s('docsHow4')]} />
            <p className="text-sm text-content-tertiary">{s('docsImportMobile')}</p>
          </Card>

          <Link to={currentUser ? '/app/import' : '/login?action=login'} className={buttonClasses({ variant: 'primary' })}>
            {s('docsImportCta')}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </Section>

        <Section id="mcp" title={s('docsMcpTitle')} icon={Plug}>
          <p className="text-[15px] leading-relaxed text-content-secondary">{s('docsMcpIntro')}</p>

          <Card padding="lg" className="space-y-4">
            <ConnectorUrlField id="docs-connector-url" />
            <Link to="/mcp" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:opacity-75 transition-opacity">
              {s('docsMcpSetup')}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </Link>
          </Card>

          <Card padding="lg" className="space-y-3">
            <H3>{s('docsMcpClientsTitle')}</H3>
            <p className="text-[15px] text-content-secondary">{s('docsMcpClients')}</p>
          </Card>

          <Card padding="lg" className="space-y-4">
            <H3>{s('docsMcpCanTitle')}</H3>
            <Checklist items={[s('docsMcpCanTx'), s('docsMcpCanImport'), s('docsMcpCanAccounts'), s('docsMcpCanPlan'), s('docsMcpCanReports')]} />
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card padding="lg" className="space-y-3">
              <div className="flex items-center gap-2">
                <Ban className="h-5 w-5 text-negative" aria-hidden="true" />
                <H3>{s('docsMcpCannotTitle')}</H3>
              </div>
              <p className="text-[15px] text-content-secondary">{s('docsMcpCannot')}</p>
            </Card>
            <Card padding="lg" className="space-y-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-brand" aria-hidden="true" />
                <H3>{s('docsMcpPermsTitle')}</H3>
              </div>
              <p className="text-[15px] text-content-secondary">{s('docsMcpPerms')}</p>
            </Card>
          </div>
        </Section>

        <Section id="faq" title={s('docsFaqTitle')} icon={HelpCircle}>
          <div className="space-y-3">
            {faq.map((item) => (
              <details key={item.q} className="group rounded-2xl bg-surface-elevated p-5 ring-1 ring-line-subtle">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-content">
                  {item.q}
                  <ArrowRight className="h-4 w-4 shrink-0 text-content-tertiary transition-transform group-open:rotate-90 rtl:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 text-[15px] text-content-secondary">{item.a}</p>
              </details>
            ))}
          </div>
        </Section>

        <Card padding="lg" className="text-center space-y-3">
          <h2 className="font-rounded text-xl font-semibold text-content">{s('docsHelpTitle')}</h2>
          <p className="text-[15px] text-content-secondary">{s('docsHelpBody')}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/support" className={buttonClasses({ variant: 'secondary' })}>{s('docsHelpCta')}</Link>
            <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: 'secondary' })}>Discord</a>
          </div>
        </Card>
      </main>

      <footer className="relative border-t border-line-subtle py-8 text-center text-sm text-content-tertiary">
        © {new Date().getFullYear()} Recta
      </footer>
    </div>
  );
};

export default Docs;
