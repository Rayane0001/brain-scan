import { defineEnvVars } from '@sveltejs/kit/env';

// All optional: without them, Rappel drafts with its deterministic template. Parsed in lib/server/rappel/openai.ts.
const optionnel = (description: string) => ({ schema: (v: string | undefined) => v, description });

export const variables = defineEnvVars({
	RAPPEL_IA_BASE_URL: optionnel('OpenAI-compatible base URL, e.g. https://api.openai.com/v1'),
	RAPPEL_IA_CLE: optionnel('API key; leave empty for Ollama/vLLM'),
	RAPPEL_IA_MODELE: optionnel('Model name'),
	RAPPEL_IA_TIMEOUT_MS: optionnel('Request timeout in ms (default 8000)'),
	RAPPEL_IA_MAX_APPELS: optionnel('Max provider calls per server instance (default 50)')
});
