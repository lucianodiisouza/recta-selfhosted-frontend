import { API_BASE_URL } from '../utils/api';

/**
 * Remote MCP (AI assistant integrations). The Ajustes > Integrações card stays hidden until the
 * backend turns /mcp and /oauth/* on for everyone: set VITE_MCP_ENABLED=true at launch.
 * The consent route (/oauth/authorize) and the /mcp help page are never gated.
 */
export const MCP_ENABLED = import.meta.env.VITE_MCP_ENABLED === 'true';

/** The URL people paste into Claude, ChatGPT and other MCP clients. */
export const MCP_CONNECTOR_URL = `${API_BASE_URL.replace(/\/+$/, '')}/mcp`;
