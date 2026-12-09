import { Link } from 'react-router-dom';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { analyticsHelpers } from '../../utils/analytics';
import RectaMark from '../RectaMark';
import { useLandingStrings } from './strings';
import { useRevealOnScroll } from './useRevealOnScroll';

const CLIENTS = ['Claude', 'ChatGPT', 'Claude Code', 'Cursor'];

/** Landing: the remote MCP connector, with a static chat showing what it is like. */
const AiConnectorSection = () => {
  const s = useLandingStrings();
  const { ref, visible } = useRevealOnScroll<HTMLElement>('ai_connector');
  const reveal = (extra = '') => `transition-opacity duration-700 ${visible ? `opacity-100 ${extra}` : 'opacity-0'}`;

  const chat = [
    { from: 'user', text: s('aiChatUser1') },
    { from: 'bot', text: s('aiChatBot1') },
    { from: 'user', text: s('aiChatUser2') },
    { from: 'bot', text: s('aiChatBot2') },
  ] as const;

  return (
    <section id="ai" ref={ref} className="px-4 sm:px-6 lg:px-8 pb-20 lg:pb-24 scroll-mt-16" aria-labelledby="landing-ai-title">
      <div className="relative max-w-6xl mx-auto overflow-hidden rounded-[2rem] bg-ink text-paper dark:bg-ink-soft dark:ring-1 dark:ring-white/5 px-6 py-12 sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -top-32 -end-24 h-80 w-80 rounded-full bg-brand-600/30 blur-3xl" aria-hidden="true" />

        <div className="relative grid lg:grid-cols-2 gap-12 items-center">
          <div className={reveal('animate-fade-in-left')}>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink mb-4">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {s('aiEyebrow')}
            </p>
            <h2 id="landing-ai-title" className="text-3xl lg:text-4xl !font-semibold !tracking-tight mb-4">
              {s('aiTitle')}
            </h2>
            <p className="text-lg text-paper/70 mb-7">{s('aiSubtitle')}</p>

            <ul className="space-y-3 mb-8">
              {[s('aiPoint1'), s('aiPoint2'), s('aiPoint3')].map((point) => (
                <li key={point} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-paper/80">{point}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mb-8">
              <Link
                to="/mcp"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-paper text-ink px-6 py-3 text-base font-medium transition-transform duration-200 hover:scale-[1.03] active:scale-95 group"
                onClick={() => analyticsHelpers.logLandingNavClicked('mcp_help')}
              >
                {s('aiCta')}
                <ArrowRight className="h-5 w-5 group-hover:translate-x-1 rtl:rotate-180 transition-transform" aria-hidden="true" />
              </Link>
              <Link
                to="/docs#mcp"
                className="text-sm font-medium text-paper/70 hover:text-paper transition-colors"
                onClick={() => analyticsHelpers.logLandingNavClicked('docs_mcp')}
              >
                {s('aiDocs')}
              </Link>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-paper/45 mb-2.5">{s('aiWorksWith')}</p>
              <ul className="flex flex-wrap gap-2">
                {CLIENTS.map((c) => (
                  <li key={c} className="rounded-full border border-white/15 px-3 py-1 text-sm font-medium text-paper/80">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className={reveal('animate-fade-in-right')} aria-hidden="true">
            <div className="rounded-3xl bg-paper text-ink dark:bg-ink dark:text-paper p-5 sm:p-6 shadow-2xl shadow-black/30">
              <ul className="space-y-3">
                {chat.map((msg, i) =>
                  msg.from === 'user' ? (
                    <li key={i} className="flex justify-end">
                      <p className="max-w-[85%] rounded-2xl rounded-ee-md bg-brand-600 px-4 py-2.5 text-[15px] font-medium text-white">
                        {msg.text}
                      </p>
                    </li>
                  ) : (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white dark:bg-ink-soft ring-1 ring-ink/10 dark:ring-white/10">
                        <RectaMark className="h-3.5 w-auto text-ink dark:text-paper" />
                      </span>
                      <div className="max-w-[85%]">
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink/45 dark:text-paper/45">
                          {s('aiAssistant')} · Recta
                        </p>
                        <p className="rounded-2xl rounded-ss-md bg-white dark:bg-ink-soft px-4 py-2.5 text-[15px] text-ink/85 dark:text-paper/85 ring-1 ring-ink/5 dark:ring-white/5">
                          {msg.text}
                        </p>
                      </div>
                    </li>
                  )
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AiConnectorSection;
