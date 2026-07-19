/**
 * Provider map. Every entry speaks the OpenAI chat-completions protocol, so one
 * client covers all of them — switching is a single `LLM_PROVIDER=` line in .env.
 *
 * vision       — accepts image parts (required for photo_submit triage)
 * jsonSchema   — supports response_format:{type:'json_schema'}; false falls back
 *                to json_object + the schema inlined in the prompt
 * freeTier     — rough free allowance, for the setup docs; verify before relying on it
 */
const PROVIDERS = {
  gemini: {
    label: 'Google Gemini (AI Studio)',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    apiKeyEnv: 'GEMINI_API_KEY',
    defaultModel: 'gemini-2.5-flash',
    vision: true,
    jsonSchema: true,
    freeTier: '~1500 req/ngày, không cần thẻ',
    keysUrl: 'https://aistudio.google.com/apikey',
  },
  groq: {
    label: 'Groq',
    baseURL: 'https://api.groq.com/openai/v1',
    apiKeyEnv: 'GROQ_API_KEY',
    defaultModel: 'llama-3.3-70b-versatile',
    vision: false,
    jsonSchema: true,
    freeTier: '~1000 req/ngày, 30 req/phút',
    keysUrl: 'https://console.groq.com/keys',
  },
  openrouter: {
    label: 'OpenRouter',
    baseURL: 'https://openrouter.ai/api/v1',
    apiKeyEnv: 'OPENROUTER_API_KEY',
    defaultModel: 'google/gemini-2.0-flash-exp:free',
    vision: true,
    jsonSchema: false, // varies by underlying model — use the prompt fallback
    freeTier: '50 req/ngày với model :free',
    keysUrl: 'https://openrouter.ai/keys',
  },
  cerebras: {
    label: 'Cerebras',
    baseURL: 'https://api.cerebras.ai/v1',
    apiKeyEnv: 'CEREBRAS_API_KEY',
    defaultModel: 'llama-3.3-70b',
    vision: false,
    jsonSchema: true,
    freeTier: 'free tier, rất nhanh',
    keysUrl: 'https://cloud.cerebras.ai',
  },
  ollama: {
    label: 'Ollama (chạy máy local)',
    baseURL: 'http://localhost:11434/v1',
    apiKeyEnv: null, // local server ignores the key
    defaultModel: 'llama3.2',
    vision: false,
    jsonSchema: true,
    freeTier: 'miễn phí hoàn toàn, chạy offline',
    keysUrl: 'https://ollama.com',
  },
  openai: {
    label: 'OpenAI',
    baseURL: 'https://api.openai.com/v1',
    apiKeyEnv: 'OPENAI_API_KEY',
    defaultModel: 'gpt-4o-mini',
    vision: true,
    jsonSchema: true,
    freeTier: 'trả phí',
    keysUrl: 'https://platform.openai.com/api-keys',
  },
};

module.exports = { PROVIDERS };
