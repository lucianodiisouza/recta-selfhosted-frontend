import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AlertCircle, ArrowLeftRight, Eye, Loader2, PencilLine, RotateCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n, Translations } from '../context/I18nContext';
import { AuthorizeRequest, useAuthorizeDecision, useAuthorizeInfo } from '../hooks/api/useOAuth';
import { clearPendingAuthorize, savePendingAuthorize } from '../utils/pendingJoin';
import { Button, buttonClasses, cn, IconBadge, Skeleton, Switch } from '../components/ui';
import RectaMark from '../components/RectaMark';
import ClientLogo from '../components/mcp/ClientLogo';

/** RFC 7636: 43 to 128 unreserved characters (a base64url SHA-256 is 43). */
const CODE_CHALLENGE = /^[A-Za-z0-9\-._~]{43,128}$/;

const fill = (template: string, vars: Record<string, string>) =>
  template.replace(/{{(\w+)}}/g, (match, key: string) => vars[key] ?? match);

/** The consent request from the query string, or null when it is missing or malformed. */
function parseRequest(search: string): AuthorizeRequest | null {
  const q = new URLSearchParams(search);
  const get = (key: string) => q.get(key)?.trim() || undefined;
  const clientId = get('client_id');
  const redirectUri = get('redirect_uri');
  const codeChallenge = get('code_challenge');
  if (!clientId || !redirectUri || !codeChallenge) return null;
  if (get('response_type') !== 'code' || get('code_challenge_method') !== 'S256') return null;
  if (!CODE_CHALLENGE.test(codeChallenge)) return null;
  try {
    new URL(redirectUri);
  } catch {
    return null;
  }
  return {
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    scope: get('scope'),
    state: q.get('state') ?? undefined,
    resource: get('resource'),
  };
}

type ApiError = Error & { code?: string; status?: number };

function errorMessage(err: unknown, t: Translations): string {
  const { code, status } = (err ?? {}) as ApiError;
  switch (code) {
    case 'invalid_request':
      return t.oauthErrorInvalidRequest;
    case 'invalid_client':
      return t.oauthErrorInvalidClient;
    case 'invalid_redirect_uri':
      return t.oauthErrorInvalidRedirect;
    case 'invalid_scope':
      return t.oauthErrorInvalidScope;
    case 'EMAIL_NOT_VERIFIED':
      return t.oauthErrorEmailNotVerified;
  }
  // MCP_ENABLED off on the backend: the routes are not registered.
  if (status === 404) return t.oauthErrorUnavailable;
  return t.oauthErrorGeneric;
}

/** Same frame as the join page: soft brand glow behind one centered card. */
const Shell = ({ children, busy }: { children: React.ReactNode; busy?: boolean }) => (
  <div className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-surface py-10 px-4 sm:px-6">
    <div className="pointer-events-none absolute left-1/2 top-1/3 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/15 blur-3xl" aria-hidden="true" />
    <main
      className="relative w-full max-w-md space-y-6 rounded-2xl bg-surface-elevated p-6 sm:p-8 shadow-floating ring-1 ring-line-subtle animate-fade-in motion-reduce:animate-none"
      aria-busy={busy || undefined}
    >
      {children}
    </main>
  </div>
);

const ErrorScreen = ({ message, onRetry }: { message: string; onRetry?: () => void }) => {
  const { t } = useI18n();
  return (
    <Shell>
      <div className="flex flex-col items-center text-center" role="alert">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-negative-soft text-negative-on-soft">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-rounded text-xl font-semibold text-content">{t.oauthErrorTitle}</h1>
        <p className="mt-2 text-[15px] text-content-secondary">{message}</p>
      </div>
      <div className="grid gap-3">
        {onRetry && (
          <Button variant="secondary" size="lg" fullWidth icon={RotateCw} onClick={onRetry}>
            {t.oauthRetry}
          </Button>
        )}
        <Link to="/app" className={buttonClasses({ variant: onRetry ? 'ghost' : 'secondary', size: 'lg', fullWidth: true })}>
          {t.oauthGoToApp}
        </Link>
      </div>
    </Shell>
  );
};

/**
 * /oauth/authorize: where an AI assistant (Claude, ChatGPT...) sends the browser to ask for access
 * to the Recta account. Signed out, the request is kept and the person signs in first; signed in,
 * they see who is asking and what it can do, then Allow or Cancel. Either way the API answers with
 * the client's redirect URL. Malformed requests and API errors stay here: never redirect blindly.
 */
const OAuthAuthorize = () => {
  const location = useLocation();
  const { currentUser, logout } = useAuth();
  const { t } = useI18n();
  const request = useMemo(() => parseRequest(location.search), [location.search]);
  const infoParams = useMemo(
    () => (request && currentUser ? { client_id: request.client_id, redirect_uri: request.redirect_uri, scope: request.scope } : null),
    [request, currentUser],
  );
  const info = useAuthorizeInfo(infoParams);
  const decide = useAuthorizeDecision();
  const [readOnly, setReadOnly] = useState(false);
  const [pending, setPending] = useState<'allow' | 'deny' | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) clearPendingAuthorize();
  }, [currentUser]);

  if (!currentUser) {
    // Kept before <Navigate> runs, so Login's postLoginPath() brings the person back here.
    // Idempotent, so it is safe in render.
    savePendingAuthorize(location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }

  if (!request) return <ErrorScreen message={t.oauthErrorInvalidRequest} />;

  if (info.isError) {
    const { code, status } = info.error as ApiError;
    const retryable = !code?.startsWith('invalid_') && status !== 404 && code !== 'EMAIL_NOT_VERIFIED';
    return <ErrorScreen message={errorMessage(info.error, t)} onRetry={retryable ? () => info.refetch() : undefined} />;
  }

  if (info.isLoading || !info.data) {
    return (
      <Shell busy>
        <div className="flex items-center justify-center gap-3">
          <Skeleton className="h-14 w-14 rounded-2xl" />
          <Skeleton className="h-1.5 w-10" />
          <Skeleton className="h-14 w-14 rounded-2xl" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-6 w-4/5 mx-auto" />
          <Skeleton className="h-4 w-1/2 mx-auto" />
        </div>
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </Shell>
    );
  }

  const { client, redirectHost, scopes } = info.data;
  const vars = { client: client.name, host: redirectHost };
  const wantsWrite = scopes.includes('write');
  const writeGranted = wantsWrite && !readOnly;

  const submit = async (decision: 'allow' | 'deny') => {
    setPending(decision);
    setSubmitError(null);
    try {
      const scope = decision === 'allow' && readOnly ? 'read' : request.scope ?? scopes.join(' ');
      const { redirectTo } = await decide.mutateAsync({ ...request, scope, decision });
      setRedirecting(true);
      window.location.assign(redirectTo);
    } catch (err) {
      const code = (err as ApiError)?.code;
      setSubmitError(code ? errorMessage(err, t) : t.oauthSubmitError);
      setPending(null);
    }
  };

  const switchAccount = async () => {
    const back = location.pathname + location.search;
    await logout();
    // logout() clears sessionStorage, so the request is saved again afterwards.
    savePendingAuthorize(back);
  };

  if (redirecting) {
    return (
      <Shell busy>
        <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
          <Loader2 className="h-8 w-8 animate-spin text-brand motion-reduce:animate-none" aria-hidden="true" />
          <p className="text-[15px] text-content-secondary">{fill(t.oauthRedirecting, vars)}</p>
        </div>
      </Shell>
    );
  }

  const email = currentUser.email ?? '';
  const busy = pending !== null;

  return (
    <Shell>
      <div className="flex items-center justify-center gap-3" aria-hidden="true">
        <ClientLogo name={client.name} logoUri={client.logoUri} size="lg" />
        <div className="flex items-center gap-1 text-content-tertiary">
          <span className="h-1 w-1 rounded-full bg-current" />
          <ArrowLeftRight className="h-4 w-4" />
          <span className="h-1 w-1 rounded-full bg-current" />
        </div>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-sunken ring-1 ring-line-subtle">
          <RectaMark className="h-6 w-auto text-content" />
        </div>
      </div>

      <div className="space-y-2 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t.oauthHeading}</p>
        <h1 className="font-rounded text-2xl font-bold tracking-tight text-content text-balance">{fill(t.oauthTitle, vars)}</h1>
        <p className="text-sm text-content-secondary">
          {t.oauthRedirectNote.split('{{host}}').map((part, i, all) => (
            <span key={i}>
              {part}
              {i < all.length - 1 && <span className="font-semibold text-content">{redirectHost}</span>}
            </span>
          ))}
        </p>
      </div>

      <section className="rounded-xl bg-surface-sunken p-4 text-start" aria-labelledby="oauth-can">
        <h2 id="oauth-can" className="mb-3 text-sm font-medium text-content-secondary">{t.oauthCanTitle}</h2>
        <ul className="space-y-3">
          <li className="flex items-start gap-3">
            <IconBadge icon={Eye} size="sm" />
            <div>
              <p className="text-[15px] font-semibold text-content">{t.oauthScopeReadTitle}</p>
              <p className="text-sm text-content-secondary">{t.oauthScopeReadDesc}</p>
            </div>
          </li>
          {wantsWrite && (
            <li
              className={cn('flex items-start gap-3 transition-opacity duration-200 motion-reduce:transition-none', !writeGranted && 'opacity-40')}
              aria-hidden={!writeGranted || undefined}
            >
              <IconBadge icon={PencilLine} size="sm" />
              <div>
                <p className={cn('text-[15px] font-semibold text-content', !writeGranted && 'line-through')}>{t.oauthScopeWriteTitle}</p>
                <p className="text-sm text-content-secondary">{t.oauthScopeWriteDesc}</p>
              </div>
            </li>
          )}
        </ul>
        {wantsWrite && (
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-line-subtle pt-4">
            <div>
              <p className="text-[15px] font-semibold text-content">{t.oauthReadOnlyLabel}</p>
              <p className="text-sm text-content-secondary">{fill(t.oauthReadOnlyHint, vars)}</p>
            </div>
            <Switch checked={readOnly} onChange={setReadOnly} label={t.oauthReadOnlyLabel} disabled={busy} />
          </div>
        )}
      </section>

      <div className="flex items-center gap-3 rounded-xl ring-1 ring-line-subtle px-3 py-2.5 text-start">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft font-rounded text-sm font-semibold text-brand-on-soft" aria-hidden="true">
          {(email[0] ?? '?').toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-content-tertiary">{t.oauthAccountLabel}</p>
          <p className="truncate text-sm font-medium text-content" title={email}>{email}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={switchAccount} disabled={busy}>
          {t.oauthSwitchAccount}
        </Button>
      </div>

      {submitError && (
        <p className="rounded-lg bg-negative-soft px-3 py-2 text-sm text-negative-on-soft" role="alert">{submitError}</p>
      )}

      <div className="grid gap-3">
        <Button size="lg" fullWidth icon={ShieldCheck} isLoading={pending === 'allow'} disabled={busy} onClick={() => submit('allow')}>
          {t.oauthAllow}
        </Button>
        <Button variant="ghost" size="lg" fullWidth isLoading={pending === 'deny'} disabled={busy} onClick={() => submit('deny')}>
          {t.cancel}
        </Button>
      </div>

      <div className="space-y-1 text-center text-xs text-content-tertiary">
        <p>{t.oauthTrustNote}</p>
        <p>{t.oauthRevokeNote}</p>
      </div>
    </Shell>
  );
};

export default OAuthAuthorize;
