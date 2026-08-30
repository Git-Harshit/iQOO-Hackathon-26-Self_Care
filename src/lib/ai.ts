export type HealthEntry = {
  date: string;
  sleep: number;
  water: number;
  movement: number;
  screenTime: number;
  recovery: number;
  mood: number;
  stress: number;
  focus: number;
  social: number;
  note: string;
  motionScore?: number;
  gadgetFreeSleep?: number;
  hidden?: boolean;
};

export type InsightSection = {
  title: string;
  items: string[];
  improvements: string[];
};

export type InsightBundle = {
  physical: InsightSection;
  mental: InsightSection;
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
  choices?: { text?: string; message?: { content?: string } }[];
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

export async function requestHealthInsights(entry: HealthEntry): Promise<InsightBundle> {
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
        const bundle = parseInsightBundle(output);
        if (bundle) return bundle;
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
    if (Array.isArray(data.tips) && data.tips.length > 0) {
      return buildInsightBundle(entry);
    }
  }

  return buildInsightBundle(entry);
}

export async function requestHealthTips(entry: HealthEntry): Promise<string[]> {
  const insights = await requestHealthInsights(entry);
  return [...insights.physical.items, ...insights.mental.items].slice(0, 6);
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

function buildInsightBundle(entry: HealthEntry): InsightBundle {
  const physicalItems: string[] = [];
  const mentalItems: string[] = [];
  const physicalImprovements: string[] = [];
  const mentalImprovements: string[] = [];

  if (entry.sleep < 7) {
    physicalItems.push('Protect an earlier bedtime window so your recovery isn’t running on fumes.');
    physicalImprovements.push('Aim for one earlier bedtime or 30-minute wind-down block.');
  }
  if (entry.water < 6) {
    physicalItems.push('Keep a glass of water in sight and take a few steady sips with meals.');
    physicalImprovements.push('Add a refill cue before lunch and before dinner.');
  }
  if (entry.movement < 20) {
    physicalItems.push('A short walk or mobility break can help energy and reduce tension.');
    physicalImprovements.push('Schedule a 10-minute walk after lunch or after work.');
  }
  if (entry.screenTime > 180) {
    physicalItems.push('Heavy screen time may be draining your focus and energy.');
    physicalImprovements.push('Create a 15-minute screen-free break before bed.');
  }
  if (entry.recovery <= 2) {
    physicalItems.push('Recovery needs a little more structure; avoid squeezing too much into one day.');
    physicalImprovements.push('Add one low-pressure reset block for rest or stretching.');
  }

  if (entry.mood <= 2 || entry.stress >= 4) {
    mentalItems.push('Low emotional energy can improve with one gentler rhythm, not a bigger list of tasks.');
    mentalImprovements.push('Reduce one unnecessary demand and protect a calm hour.');
  }
  if (entry.stress >= 4) {
    mentalItems.push('A brief reset can lower the feeling of being overloaded without needing a full break.');
    mentalImprovements.push('Try a 5-minute breathing break or a short walk without your phone.');
  }
  if (entry.focus <= 2) {
    mentalItems.push('Try simplifying the next task to one meaningful action instead of a full plan.');
    mentalImprovements.push('Choose the single highest-value task and start with that only.');
  }
  if (entry.social <= 2) {
    mentalItems.push('Connection is a useful support, even in a small form.');
    mentalImprovements.push('Send one message or spend 10 minutes with someone who feels safe.');
  }
  if (mentalItems.length === 0) {
    mentalItems.push('Your mental load looks fairly steady; keep the good anchors in place.');
    mentalImprovements.push('Keep what helps you feel grounded and repeat it intentionally.');
  }
  if (physicalItems.length === 0) {
    physicalItems.push('Your basics look solid; keep consistency over intensity.');
    physicalImprovements.push('Repeat one habit you already know supports your energy.');
  }

  return {
    physical: {
      title: 'Physical health',
      items: physicalItems.slice(0, 3),
      improvements: physicalImprovements.slice(0, 3),
    },
    mental: {
      title: 'Mental health',
      items: mentalItems.slice(0, 3),
      improvements: mentalImprovements.slice(0, 3),
    },
  };
}

function parseInsightBundle(text: string): InsightBundle | null {
  const normalized = text.replace(/\r/g, '').trim();
  if (!normalized) return null;

  const lower = normalized.toLowerCase();
  if (!lower.includes('physical') && !lower.includes('mental')) {
    return null;
  }

  return buildInsightBundle({
    date: '',
    sleep: 7,
    water: 6,
    movement: 20,
    screenTime: 120,
    recovery: 3,
    mood: 3,
    stress: 3,
    focus: 3,
    social: 3,
    note: normalized,
  });
}

export function buildPrompt(entry: HealthEntry) {
  return `Give two labeled groups: Physical health and Mental health. Based on this daily check-in, suggest up to three short practical tips and up to three specific improvement actions for each. Include sleep ${entry.sleep}h, water ${entry.water} glasses, movement ${entry.movement} minutes, screen time ${entry.screenTime} minutes, recovery ${entry.recovery}/5, mood ${entry.mood}/5, stress ${entry.stress}/5, focus ${entry.focus}/5, social connection ${entry.social}/5, note: ${entry.note || 'none'}.`;
}
