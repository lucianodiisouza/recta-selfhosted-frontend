import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../utils/api';

export type OAuthScope = 'read' | 'write';

export interface AuthorizeInfo {
  client: { id: string; name: string; logoUri: string | null };
  redirectHost: string;
  scopes: OAuthScope[];
}

export interface AuthorizeRequest {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
  scope?: string;
  state?: string;
  resource?: string;
}

export interface McpConnection {
  id: string;
  clientName: string;
  clientLogoUri: string | null;
  scopes: OAuthScope[] | string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Scopes come as an array; a space-separated string is accepted too. */
export const connectionScopes = (scopes: McpConnection['scopes']): string[] =>
  Array.isArray(scopes) ? scopes : String(scopes ?? '').split(/\s+/).filter(Boolean);

/** Client, redirect host and scopes of a consent request (GET /oauth/authorize/info). */
export function useAuthorizeInfo(params: { client_id: string; redirect_uri: string; scope?: string } | null) {
  return useQuery({
    queryKey: ['oauth', 'authorize', params],
    queryFn: async () => {
      const response = await apiClient.get<AuthorizeInfo>('/oauth/authorize/info', params ?? undefined);
      return response.data!;
    },
    enabled: Boolean(params),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}

/** Allow or deny: the API answers with the URL to send the browser back to the client. */
export function useAuthorizeDecision() {
  return useMutation({
    mutationFn: async (body: AuthorizeRequest & { decision: 'allow' | 'deny' }) => {
      const response = await apiClient.post<{ redirectTo: string }>('/oauth/authorize', body);
      return response.data!;
    },
  });
}

/** Assistants connected to the account (GET /oauth/connections). */
export function useMcpConnections(enabled = true) {
  return useQuery({
    queryKey: ['oauth', 'connections'],
    queryFn: async () => {
      const response = await apiClient.get<McpConnection[]>('/oauth/connections');
      return response.data ?? [];
    },
    enabled,
  });
}

export function useRevokeMcpConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/oauth/connections/${encodeURIComponent(id)}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['oauth', 'connections'] });
    },
  });
}
