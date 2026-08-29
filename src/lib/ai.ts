export type HealthEntry = {
  date: string;
  sleep: number;
  water: number;
  movement: number;
  mood: number;
  note: string;
};

export type LocalModelInfo = {
  name: string;
  filename: string;
  sizeMb: number;
  quantization: string;
  context: number;
  recommended: boolean;
  androidAbi: string[];
  source: string;
  path: string;
  usage: string;
};

export type LlamaCppBundle = {
  model: LocalModelInfo;
  prompt: string;
  command: string;
  notes: string;
};

type TipsResponse = { tips: string[] };
type LlamaServerResponse = {
  content?: string;
  text?: string;
  message?: { content?: string };
  choices?: Array<{ text?: string; message?: { content?: string } }>;
};

export function buildLocalModelCatalog(): LocalModelInfo[] {
  return [
    {
      name: 'Llama 3.2 1B Instruct Q4_K_M',
      filename: 'llama-3.2-1b-instruct-q4_k_m.gguf',
      sizeMb: 740,
      quantization: 'Q4_K_M',
      context: 4096,
      recommended: true,
      androidAbi: ['arm64-v8a', 'armeabi-v7a'],
      source: 'https://huggingface.co/ggml-org/llama-3.2-1b-instruct-q4_k_m.gguf',
      path: 'assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf',
      usage: 'Fastest general-purpose phone choice for a daily wellness coach.',
    },
    {
      name: 'Qwen2.5 1.5B Instruct Q4_K_M',
      filename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
      sizeMb: 980,
      quantization: 'Q4_K_M',
      context: 8192,
      recommended: false,
      androidAbi: ['arm64-v8a'],
      source: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF',
      path: 'assets/models/llama.cpp/qwen2.5-1.5b-instruct-q4_k_m.gguf',
      usage: 'Slightly higher quality, still viable on modern Android phones.',
    },
    {
      name: 'TinyLlama 1.1B Chat Q4_0',
      filename: 'tinyllama-1.1b-chat-v1.0.Q4_0.gguf',
      sizeMb: 620,
      quantization: 'Q4_0',
      context: 2048,
      recommended: false,
      androidAbi: ['arm64-v8a', 'armeabi-v7a', 'x86_64'],
      source: 'https://huggingface.co/TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF',
      path: 'assets/models/llama.cpp/tinyllama-1.1b-chat-v1.0.Q4_0.gguf',
      usage: 'Lightweight fallback when storage or memory is limited.',
    },
  ];
}

export function selectBestModelForAndroid(androidAbi = 'arm64-v8a'): LocalModelInfo {
  const normalizedAbi = (androidAbi || 'arm64-v8a').toLowerCase();
  const catalog = buildLocalModelCatalog();
  const candidates = catalog.filter((model) => model.androidAbi.includes(normalizedAbi));

  if (candidates.length > 0) {
    return candidates.find((model) => model.recommended) ?? candidates[0];
  }

  return catalog.find((model) => model.recommended) ?? catalog[0];
}

export function buildLlamaCppBundle(entry: HealthEntry, androidAbi = 'arm64-v8a'): LlamaCppBundle {
  const model = selectBestModelForAndroid(androidAbi);
  const prompt = buildPrompt(entry);
  const command = `./llama-server -m ${model.path} --port 8080 --ctx-size ${model.context} --n-gpu-layers 0 --log-disable`;

  return {
    model,
    prompt,
    command,
    notes: 'Bundle the selected `.gguf` file under assets/models/llama.cpp and start llama-server locally on Android before using the local endpoint.',
  };
}

export async function requestHealthTips(entry: HealthEntry): Promise<string[]> {
  const localEndpoint = process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT || process.env.EXPO_PUBLIC_LOCAL_LLM_ENDPOINT || 'http://127.0.0.1:8080/completion';
  if (localEndpoint) {
    try {
      const response = await fetch(localEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: buildPrompt(entry),
          stream: false,
          temperature: 0.6,
          n_predict: 220,
          stop: ['\n\n', 'USER:', 'ASSISTANT:'],
        }),
      });
      if (!response.ok) throw new Error('Local llama.cpp server unavailable.');
      const data = (await response.json()) as LlamaServerResponse;
      const output = extractLocalModelOutput(data);
      if (output) {
        const tips = parseTipsFromResponse(output);
        if (tips.length > 0) return tips.slice(0, 3);
      }
    } catch {
      // Local path failed; try remote next.
    }
  }

  const endpoint = process.env.EXPO_PUBLIC_AI_ENDPOINT;
  if (endpoint) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: buildPrompt(entry), entry }),
    });
    if (!response.ok) throw new Error('The tips service is unavailable.');
    const data = (await response.json()) as TipsResponse;
    if (!Array.isArray(data.tips) || data.tips.length === 0) throw new Error('Invalid tips response.');
    return data.tips.slice(0, 3);
  }

  const localModelPath = process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH || 'assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf';
  if (localModelPath) {
    const bundle = buildLlamaCppBundle(entry);
    const fallback = buildInsightFallback(entry);
    return fallback.map((tip) => `${bundle.model.name}: ${tip}`).slice(0, 3);
  }

  return buildInsightFallback(entry);
}

function extractLocalModelOutput(response: LlamaServerResponse): string {
  if (typeof response.content === 'string' && response.content.trim()) return response.content;
  if (typeof response.text === 'string' && response.text.trim()) return response.text;
  if (typeof response.message?.content === 'string' && response.message.content.trim()) return response.message.content;

  const firstChoice = response.choices?.[0];
  if (firstChoice?.text) return firstChoice.text;
  if (firstChoice?.message?.content) return firstChoice.message.content;

  return '';
}

function parseTipsFromResponse(text: string): string[] {
  const normalized = text
    .replace(/\r/g, '')
    .replace(/\*\s*/g, '')
    .replace(/\n{3,}/g, '\n')
    .trim();

  if (!normalized) return [];

  const lines = normalized
    .split(/\n+/)
    .map((line) => line
      .replace(/^(?:\d+[.)]|[-•*])\s*/, '')
      .replace(/^\.\s*/, '')
      .trim())
    .filter(Boolean);

  if (lines.length >= 3) return lines.slice(0, 3);

  const matches = [...normalized.matchAll(/(?:^|\s)(?:\d[.\)]|[-•])?\s*([^\n.]{20,120})/g)]
    .map((match) => match[1]?.trim().replace(/^\.\s*/, ''))
    .filter(Boolean);

  return matches.slice(0, 3);
}

function buildInsightFallback(entry: HealthEntry): string[] {
  const tips: string[] = [];
  if (entry.sleep < 7) tips.push('Protect a little more wind-down time tonight; your body may need extra recovery.');
  if (entry.water < 6) tips.push('Keep water visible and take a few easy sips with your next meal.');
  if (entry.movement < 20) tips.push('A gentle ten-minute walk or stretch could be a kind reset for your energy.');
  if (entry.mood <= 2) tips.push('Make space for one low-pressure thing that usually helps you feel supported.');
  if (tips.length < 3) tips.push('Your basics look steady. Notice what helped today and make it easy to repeat tomorrow.');
  return tips.slice(0, 3);
}

export function buildPrompt(entry: HealthEntry) {
  return `Give three short, practical, non-diagnostic wellness tips based on this daily check-in: sleep ${entry.sleep} hours, water ${entry.water} glasses, movement ${entry.movement} minutes, mood ${entry.mood}/5, note: ${entry.note || 'none'}. Return as a numbered list of three items.`;
}
