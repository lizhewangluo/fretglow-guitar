/**
 * Universal Dual-Provider AI Client with Automatic Failover for Cloudflare Pages Functions.
 * Supports:
 * 1. Google Gemini Interactions API (default free-tier 500 RPD: gemini-3.5-flash-lite)
 * 2. Any OpenAI-compatible relay/provider (s2api.top, DeepSeek, Qwen/DashScope, GLM, OpenRouter, OpenAI)
 *
 * Failover policy controlled by env.AI_PROVIDER:
 * - 'gemini-first' (default): try Gemini first, failover to OpenAI-compatible if configured
 * - 'openai-first': try OpenAI-compatible first, failover to Gemini if rate-limited/502
 * - 'gemini': Gemini only
 * - 'openai': OpenAI-compatible only
 */

export interface AiEnv {
  AI_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  OPENAI_OCR_MODEL?: string;
}

interface InteractionResponse {
  output_text?: string;
  outputs?: { type?: string; text?: string }[];
  steps?: {
    type?: string;
    content?: { type?: string; text?: string }[];
  }[];
}

function extractInteractionText(data: InteractionResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data.steps)) {
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        const hit = step.content.find((c) => typeof c?.text === 'string' && c.text.trim());
        if (hit?.text) return hit.text.trim();
      }
    }
  }
  if (Array.isArray(data.outputs)) {
    const hit = data.outputs.find((o) => typeof o?.text === 'string' && o.text.trim());
    if (hit?.text) return hit.text.trim();
  }
  return '';
}

function normalizeOpenAiBase(raw?: string): string {
  const clean = (raw || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

export function getProviderOrder(env: AiEnv): ('gemini' | 'openai')[] {
  const mode = (env.AI_PROVIDER || 'gemini-first').trim().toLowerCase();
  const hasGemini = Boolean(env.GEMINI_API_KEY);
  const hasOpenAi = Boolean(env.OPENAI_API_KEY);

  if (mode === 'gemini') return hasGemini ? ['gemini'] : [];
  if (mode === 'openai') return hasOpenAi ? ['openai'] : [];
  if (mode === 'openai-first') {
    const out: ('gemini' | 'openai')[] = [];
    if (hasOpenAi) out.push('openai');
    if (hasGemini) out.push('gemini');
    return out;
  }
  // default: gemini-first
  const out: ('gemini' | 'openai')[] = [];
  if (hasGemini) out.push('gemini');
  if (hasOpenAi) out.push('openai');
  return out;
}

export async function runTextCompletion(
  env: AiEnv,
  params: { systemInstruction: string; prompt: string }
): Promise<{ ok: true; text: string; provider: 'gemini' | 'openai'; model: string } | { ok: false; error: string }> {
  const order = getProviderOrder(env);
  if (order.length === 0) return { ok: false, error: 'NO_PROVIDER_CONFIGURED' };

  let lastErr = 'UNKNOWN_ERROR';
  for (const provider of order) {
    if (provider === 'gemini' && env.GEMINI_API_KEY) {
      const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25_000);
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            model,
            system_instruction: params.systemInstruction,
            input: params.prompt,
          }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));
        if (res.ok) {
          const data = (await res.json()) as InteractionResponse;
          const text = extractInteractionText(data);
          if (text) return { ok: true, text, provider: 'gemini', model };
          lastErr = 'GEMINI_EMPTY_OUTPUT';
        } else {
          lastErr = `GEMINI_HTTP_${res.status}`;
        }
      } catch (err) {
        lastErr = `GEMINI_ERR_${String(err).slice(0, 80)}`;
      }
    } else if (provider === 'openai' && env.OPENAI_API_KEY) {
      const base = normalizeOpenAiBase(env.OPENAI_BASE_URL);
      const model = env.OPENAI_MODEL || 'gpt-5.6-luna';
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 25_000);
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: params.systemInstruction },
              { role: 'user', content: params.prompt },
            ],
          }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const text = data.choices?.[0]?.message?.content?.trim() || '';
          if (text) return { ok: true, text, provider: 'openai', model };
          lastErr = 'OPENAI_EMPTY_OUTPUT';
        } else {
          lastErr = `OPENAI_HTTP_${res.status}`;
        }
      } catch (err) {
        lastErr = `OPENAI_ERR_${String(err).slice(0, 80)}`;
      }
    }
  }
  return { ok: false, error: lastErr };
}

export async function runStructuredJsonCompletion(
  env: AiEnv,
  params: {
    systemInstruction: string;
    prompt: string;
    cleanBase64?: string;
    mimeType?: string;
  }
): Promise<{ ok: true; rawJson: string; provider: 'gemini' | 'openai'; model: string } | { ok: false; error: string }> {
  const order = getProviderOrder(env);
  if (order.length === 0) return { ok: false, error: 'NO_PROVIDER_CONFIGURED' };

  let lastErr = 'UNKNOWN_ERROR';
  const hasImage = Boolean(params.cleanBase64 && params.mimeType);

  for (const provider of order) {
    if (provider === 'openai' && env.OPENAI_API_KEY && env.OPENAI_BASE_URL) {
      const base = normalizeOpenAiBase(env.OPENAI_BASE_URL);
      const model = hasImage
        ? env.OPENAI_OCR_MODEL || env.OPENAI_MODEL || 'deepseek-v4.1-flash'
        : env.OPENAI_MODEL || 'deepseek-v4.1-flash';
      try {
        const userContent = hasImage
          ? [
              { type: 'text', text: params.prompt },
              {
                type: 'image_url',
                image_url: { url: `data:${params.mimeType};base64,${params.cleanBase64}` },
              },
            ]
          : params.prompt;
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tid = ac ? setTimeout(() => ac.abort(), 52_000) : null;
        let res: Response;
        try {
          res = await fetch(`${base}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${env.OPENAI_API_KEY}`,
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: params.systemInstruction },
                { role: 'user', content: userContent },
              ],
              response_format: { type: 'json_object' },
            }),
            signal: ac?.signal,
          });
        } finally {
          if (tid !== null) clearTimeout(tid);
        }
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const text = (data.choices?.[0]?.message?.content || '')
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          if (text) return { ok: true, rawJson: text, provider: 'openai', model };
          lastErr = 'OPENAI_JSON_EMPTY';
        } else {
          lastErr = `OPENAI_JSON_HTTP_${res.status}`;
        }
      } catch (err) {
        lastErr = `OPENAI_JSON_ERR_${String(err).slice(0, 80)}`;
      }
    } else if (provider === 'gemini' && env.GEMINI_API_KEY) {
      const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      try {
        const inputPayload = hasImage
          ? [
              { type: 'text', text: params.prompt },
              { type: 'image', data: params.cleanBase64, mime_type: params.mimeType },
            ]
          : params.prompt;
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tid = ac ? setTimeout(() => ac.abort(), 52_000) : null;
        let res: Response;
        try {
          res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': env.GEMINI_API_KEY,
            },
            body: JSON.stringify({
              model,
              system_instruction: params.systemInstruction,
              input: inputPayload,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
              },
            }),
            signal: ac?.signal,
          });
        } finally {
          if (tid !== null) clearTimeout(tid);
        }
        if (res.ok) {
          const data = (await res.json()) as InteractionResponse;
          const text = extractInteractionText(data)
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          if (text) return { ok: true, rawJson: text, provider: 'gemini', model };
          lastErr = 'GEMINI_JSON_EMPTY';
        } else {
          lastErr = `GEMINI_JSON_HTTP_${res.status}`;
        }
      } catch (err) {
        lastErr = `GEMINI_JSON_ERR_${String(err).slice(0, 80)}`;
      }
    }
  }
  return { ok: false, error: lastErr };
}

export async function runVisionJsonCompletion(
  env: AiEnv,
  params: {
    prompt: string;
    cleanBase64: string;
    mimeType: string;
    jsonSchema: Record<string, unknown>;
  }
): Promise<{ ok: true; rawJson: string; provider: 'gemini' | 'openai'; model: string } | { ok: false; error: string }> {
  const order = getProviderOrder(env);
  if (order.length === 0) return { ok: false, error: 'NO_PROVIDER_CONFIGURED' };

  let lastErr = 'UNKNOWN_ERROR';
  for (const provider of order) {
    if (provider === 'gemini' && env.GEMINI_API_KEY) {
      const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      try {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            model,
            input: [
              { type: 'text', text: params.prompt },
              { type: 'image', data: params.cleanBase64, mime_type: params.mimeType },
            ],
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: params.jsonSchema,
            },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as InteractionResponse;
          const text = extractInteractionText(data)
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          if (text) return { ok: true, rawJson: text, provider: 'gemini', model };
          lastErr = 'GEMINI_OCR_EMPTY';
        } else {
          lastErr = `GEMINI_OCR_HTTP_${res.status}`;
        }
      } catch (err) {
        lastErr = `GEMINI_OCR_ERR_${String(err).slice(0, 80)}`;
      }
    } else if (provider === 'openai' && env.OPENAI_API_KEY && env.OPENAI_BASE_URL) {
      const base = normalizeOpenAiBase(env.OPENAI_BASE_URL);
      const model = env.OPENAI_OCR_MODEL || env.OPENAI_MODEL || 'gpt-5.6-luna';
      try {
        const res = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: params.prompt },
                  {
                    type: 'image_url',
                    image_url: { url: `data:${params.mimeType};base64,${params.cleanBase64}` },
                  },
                ],
              },
            ],
            response_format: { type: 'json_object' },
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const text = (data.choices?.[0]?.message?.content || '')
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          if (text) return { ok: true, rawJson: text, provider: 'openai', model };
          lastErr = 'OPENAI_OCR_EMPTY';
        } else {
          lastErr = `OPENAI_OCR_HTTP_${res.status}`;
        }
      } catch (err) {
        lastErr = `OPENAI_OCR_ERR_${String(err).slice(0, 80)}`;
      }
    }
  }
  return { ok: false, error: lastErr };
}
