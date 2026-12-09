import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, MessageCircle, Plug, ShieldCheck, Sparkles, Unplug } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { useAuth } from '../context/AuthContext';
import { MCP_ENABLED } from '../config/mcp';
import { buttonClasses, Card, IconBadge } from '../components/ui';
import RectaMark from '../components/RectaMark';
import ConnectorUrlField from '../components/mcp/ConnectorUrlField';

const Section = ({ title, icon, children }: { title: string; icon: typeof Plug; children: ReactNode }) => (
  <Card padding="lg" className="space-y-4">
    <div className="flex items-center gap-3">
      <IconBadge icon={icon} size="sm" />
      <h2 className="font-rounded text-xl font-semibold text-content">{title}</h2>
    </div>
    {children}
  </Card>
);

const Steps = ({ steps, note }: { steps: string[]; note?: string }) => (
  <>
    <ol className="space-y-3">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft font-rounded text-sm font-semibold tabular-nums text-brand-on-soft" aria-hidden="true">
            {i + 1}
          </span>
          <p className="pt-0.5 text-[15px] text-content-secondary">{step}</p>
        </li>
      ))}
    </ol>
    {note && <p className="text-sm text-content-tertiary">{note}</p>}
  </>
);

/**
 * /mcp: public help page for the Recta connector (remote MCP). Linked from the landing, /docs and
 * Ajustes > Integrações.
 */
const McpHelp = () => {
  const { t } = useI18n();
  const { currentUser } = useAuth();
  const examples = [t.mcpHelpExample1, t.mcpHelpExample2, t.mcpHelpExample3, t.mcpHelpExample4];
  const privacy = [t.mcpHelpPrivacy1, t.mcpHelpPrivacy2, t.mcpHelpPrivacy3, t.mcpHelpPrivacy4];

  return (
    <div className="relative min-h-screen overflow-hidden bg-surface">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/15 blur-3xl" aria-hidden="true" />

      <nav className="relative border-b border-line-subtle bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-content-secondary transition-colors hover:text-content">
            <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
            {t.mcpHelpBack}
          </Link>
          <Link to="/" aria-label="Recta" className="mark-hover">
            <RectaMark className="h-7 w-auto text-content" />
          </Link>
        </div>
      </nav>

      <main className="relative mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
        <header className="space-y-4 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-on-soft">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t.mcpHelpEyebrow}
          </p>
          <h1 className="font-rounded text-3xl font-bold tracking-tight text-content text-balance sm:text-4xl">{t.mcpHelpTitle}</h1>
          <p className="mx-auto max-w-xl text-lg text-content-secondary text-pretty">{t.mcpHelpLead}</p>
        </header>

        <Card padding="lg">
          <ConnectorUrlField id="mcp-help-connector-url" />
        </Card>

        <Section title={t.mcpHelpWhatTitle} icon={Plug}>
          <p className="text-[15px] leading-relaxed text-content-secondary">{t.mcpHelpWhatBody}</p>
        </Section>

        <div className="grid gap-6 md:grid-cols-2">
          <Section title={t.mcpHelpClaudeTitle} icon={Sparkles}>
            <Steps steps={[t.mcpHelpClaudeStep1, t.mcpHelpClaudeStep2, t.mcpHelpClaudeStep3]} note={t.mcpHelpClaudeNote} />
          </Section>
          <Section title={t.mcpHelpChatGptTitle} icon={Sparkles}>
            <Steps steps={[t.mcpHelpChatGptStep1, t.mcpHelpChatGptStep2, t.mcpHelpChatGptStep3]} note={t.mcpHelpChatGptNote} />
          </Section>
        </div>

        <Card padding="lg" className="bg-surface-sunken shadow-none ring-1 ring-line-subtle">
          <h2 className="font-rounded text-lg font-semibold text-content">{t.mcpHelpOtherTitle}</h2>
          <p className="mt-1 text-[15px] text-content-secondary">{t.mcpHelpOtherBody}</p>
        </Card>

        <Section title={t.mcpHelpExamplesTitle} icon={MessageCircle}>
          <ul className="flex flex-col items-end gap-2">
            {examples.map((example) => (
              <li
                key={example}
                className="max-w-[85%] rounded-2xl rounded-ee-md bg-brand-fill px-4 py-2.5 text-[15px] font-medium text-white shadow-sm"
              >
                {example}
              </li>
            ))}
          </ul>
        </Section>

        <Section title={t.mcpHelpPrivacyTitle} icon={ShieldCheck}>
          <ul className="space-y-3">
            {privacy.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-positive" aria-hidden="true" />
                <p className="text-[15px] text-content-secondary">{item}</p>
              </li>
            ))}
          </ul>
          <Link to="/privacy" className="inline-block text-sm font-semibold text-brand hover:opacity-75 transition-opacity">
            {t.mcpHelpPrivacyLink}
          </Link>
        </Section>

        <Section title={t.mcpHelpDisconnectTitle} icon={Unplug}>
          <p className="text-[15px] leading-relaxed text-content-secondary">{t.mcpHelpDisconnectBody}</p>
          {MCP_ENABLED && currentUser && (
            <Link to="/app/settings#integrations" className={buttonClasses({ variant: 'secondary' })}>
              {t.mcpHelpOpenSettings}
            </Link>
          )}
        </Section>
      </main>

      <footer className="relative border-t border-line-subtle py-8 text-center text-sm text-content-tertiary">
        © {new Date().getFullYear()} Recta
      </footer>
    </div>
  );
};

export default McpHelp;
