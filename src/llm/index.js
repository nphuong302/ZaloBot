/**
 * Single entry point for every LLM call in the bot. Providers are configured in
 * providers.js and selected with LLM_PROVIDER; call sites only ask for
 * structured JSON and never touch a vendor SDK.
 */
const fs = require('fs');
const OpenAI = require('openai');
const config = require('../../config/config');

let client = null;
function getClient() {
  if (!client) {
    client = new OpenAI({
      apiKey: config.llm.apiKey || 'not-needed',
      baseURL: config.llm.baseUrl,
    });
  }
  return client;
}

function isConfigured() {
  return Boolean(config.llm.apiKey) || config.llm.provider === 'ollama';
}

/**
 * Asks the model for a JSON object matching `schema` (plain JSON Schema).
 *
 * @param model      model id (config.llm.triageModel / questModel)
 * @param prompt     string — the instruction text
 * @param schema     JSON Schema for the expected object
 * @param schemaName short identifier for the schema (required by json_schema mode)
 * @param imagePath  optional path to a JPEG to include; throws if the active
 *                   provider has no vision support
 * @param maxTokens  response cap
 * @returns the parsed object. Throws on API failure or unparseable output.
 */
async function completeJson({ model, prompt, schema, schemaName, imagePath = null, maxTokens = 1024 }) {
  const { provider, supportsVision, supportsJsonSchema } = config.llm;

  let text = prompt;
  const content = [];

  if (imagePath) {
    if (!supportsVision) {
      throw new Error(`provider "${provider}" khong ho tro anh — dung gemini/openrouter cho photo_submit`);
    }
    const b64 = fs.readFileSync(imagePath).toString('base64');
    content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } });
  }

  // Providers without native schema enforcement still honour json_object mode,
  // so the shape goes into the prompt instead.
  if (!supportsJsonSchema) {
    text += `\n\nTra ve DUY NHAT mot JSON object theo schema sau, khong kem giai thich:\n${JSON.stringify(schema)}`;
  }
  content.unshift({ type: 'text', text });

  const response = await getClient().chat.completions.create({
    model,
    max_tokens: maxTokens,
    messages: [{ role: 'user', content }],
    response_format: supportsJsonSchema
      ? { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } }
      : { type: 'json_object' },
  });

  const raw = response.choices?.[0]?.message?.content;
  if (!raw) throw new Error('empty response from model');

  try {
    return JSON.parse(raw);
  } catch {
    // Some models wrap JSON in a ```json fence despite json_object mode.
    const fenced = raw.match(/\{[\s\S]*\}/);
    if (!fenced) throw new Error(`model did not return JSON: ${raw.slice(0, 120)}`);
    return JSON.parse(fenced[0]);
  }
}

module.exports = { completeJson, isConfigured };
