import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';
import { MCP_CONNECTOR_URL } from '../../config/mcp';
import { Button } from '../ui';

/** Copies the connector URL, with a short "Copied" confirmation on the button. */
const ConnectorUrlField = ({ id }: { id: string }) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(MCP_CONNECTOR_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the field is selectable, so the URL can still be copied by hand
    }
  };

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-content-secondary">
        {t.mcpConnectorUrlLabel}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          value={MCP_CONNECTOR_URL}
          readOnly
          dir="ltr"
          onFocus={(e) => e.currentTarget.select()}
          className="block w-full min-w-0 flex-1 rounded-lg border border-line-subtle bg-surface px-3 py-2.5 font-mono text-sm text-content focus:border-brand focus:outline-none"
        />
        <Button variant="secondary" icon={copied ? Check : Copy} onClick={copy} aria-live="polite">
          {copied ? t.mcpCopied : t.mcpCopy}
        </Button>
      </div>
    </div>
  );
};

export default ConnectorUrlField;
