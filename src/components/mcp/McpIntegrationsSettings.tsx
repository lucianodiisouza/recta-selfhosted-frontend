import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { useToastContext } from '../../context/ToastContext';
import { connectionScopes, McpConnection, useMcpConnections, useRevokeMcpConnection } from '../../hooks/api/useOAuth';
import { Badge, Button, ErrorState, SkeletonRow } from '../ui';
import ConfirmModal from '../ConfirmModal';
import ClientLogo from './ClientLogo';
import ConnectorUrlField from './ConnectorUrlField';

const fill = (template: string, vars: Record<string, string>) =>
  template.replace(/{{(\w+)}}/g, (match, key: string) => vars[key] ?? match);

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/** "há 2 horas", "yesterday": the largest unit that fits, in the app's language. */
function relativeTime(iso: string, locale: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return rtf.format(0, 'minute');
}

const ConnectionRow = ({ connection, onDisconnect }: { connection: McpConnection; onDisconnect: () => void }) => {
  const { t, locale } = useI18n();
  const canWrite = connectionScopes(connection.scopes).includes('write');
  const connectedOn = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(connection.createdAt));
  const lastUsed = connection.lastUsedAt
    ? fill(t.mcpLastUsed, { time: relativeTime(connection.lastUsedAt, locale) })
    : t.mcpNeverUsed;

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap">
      <ClientLogo name={connection.clientName} logoUri={connection.clientLogoUri} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-[15px] font-semibold text-content">{connection.clientName}</p>
          <Badge tone={canWrite ? 'brand' : 'neutral'}>{canWrite ? t.mcpScopeReadWrite : t.mcpScopeRead}</Badge>
        </div>
        <p className="mt-0.5 text-sm text-content-secondary">
          {fill(t.mcpConnectedOn, { date: connectedOn })}
          <span aria-hidden="true"> · </span>
          <span className="sr-only">. </span>
          {lastUsed}
        </p>
      </div>
      <Button variant="tertiary" size="sm" onClick={onDisconnect} className="ms-auto">
        {t.mcpDisconnect}
      </Button>
    </li>
  );
};

/**
 * Ajustes > Integrações: the connector URL, short steps for Claude and ChatGPT, and the assistants
 * connected to the account with a way to cut each one off. Rendered only when MCP_ENABLED.
 */
const McpIntegrationsSettings = () => {
  const { t } = useI18n();
  const { success, error: showError } = useToastContext();
  const connections = useMcpConnections();
  const { hash } = useLocation();
  const cardRef = useRef<HTMLDivElement>(null);

  // Arriving from the What's New AI card (/app/settings#integrations): bring the card into view.
  useEffect(() => {
    if (hash === '#integrations') cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);
  const revoke = useRevokeMcpConnection();
  const [confirming, setConfirming] = useState<McpConnection | null>(null);

  const disconnect = async () => {
    if (!confirming) return;
    const name = confirming.clientName;
    try {
      await revoke.mutateAsync(confirming.id);
      success(fill(t.mcpDisconnected, { name }));
    } catch {
      showError(t.mcpDisconnectError);
    }
  };

  const list = connections.data ?? [];

  return (
    <div ref={cardRef} className="surface-card p-4 sm:p-6 mb-4 sm:mb-6 scroll-mt-6" id="integrations">
      <h2 className="card-title mb-4 flex items-center">
        <Sparkles className="h-5 w-5 me-2" aria-hidden="true" />
        {t.mcpSettingsTitle}
      </h2>
      <p className="text-sm font-light text-content-tertiary mb-4">{t.mcpSettingsDescription}</p>

      <div className="space-y-4">
        <ConnectorUrlField id="mcp-connector-url" />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-sunken p-4">
            <p className="text-sm font-semibold text-content">{t.mcpStepsClaudeTitle}</p>
            <p className="mt-1 text-sm text-content-secondary">{t.mcpStepsClaude}</p>
          </div>
          <div className="rounded-xl bg-surface-sunken p-4">
            <p className="text-sm font-semibold text-content">{t.mcpStepsChatGptTitle}</p>
            <p className="mt-1 text-sm text-content-secondary">{t.mcpStepsChatGpt}</p>
          </div>
        </div>

        <Link to="/mcp" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:opacity-75 transition-opacity">
          {t.mcpHelpLink}
          <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </Link>

        <div className="border-t border-line-subtle pt-4">
          <h3 className="mb-3 text-sm font-semibold text-content-secondary">{t.mcpConnectionsTitle}</h3>
          {connections.isLoading ? (
            <div className="overflow-hidden rounded-xl ring-1 ring-line-subtle">
              <SkeletonRow />
            </div>
          ) : connections.isError ? (
            <ErrorState
              className="py-6"
              title={t.mcpConnectionsError}
              retryLabel={t.oauthRetry}
              onRetry={() => connections.refetch()}
            />
          ) : list.length === 0 ? (
            <p className="rounded-xl bg-surface-sunken px-4 py-5 text-center text-sm text-content-secondary">{t.mcpConnectionsEmpty}</p>
          ) : (
            <ul className="divide-y divide-line-subtle overflow-hidden rounded-xl ring-1 ring-line-subtle">
              {list.map((c) => (
                <ConnectionRow key={c.id} connection={c} onDisconnect={() => setConfirming(c)} />
              ))}
            </ul>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={!!confirming}
        onClose={() => setConfirming(null)}
        onConfirm={disconnect}
        title={fill(t.mcpDisconnectTitle, { name: confirming?.clientName ?? '' })}
        message={fill(t.mcpDisconnectMessage, { name: confirming?.clientName ?? '' })}
        confirmText={t.mcpDisconnect}
        variant="danger"
        isLoading={revoke.isPending}
      />
    </div>
  );
};

export default McpIntegrationsSettings;
