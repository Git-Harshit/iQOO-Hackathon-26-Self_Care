import assert from 'node:assert/strict';
import test from 'node:test';

import { buildLocalModelCatalog, requestHealthTips, selectBestModelForAndroid } from './ai.ts';

test('selectBestModelForAndroid chooses the smallest viable llama.cpp model for phone inference', () => {
  const model = selectBestModelForAndroid('arm64-v8a');

  assert.ok(model, 'Expected a model recommendation for Android arm64');
  assert.match(model.name, /Q4|q4|Instruct/i, 'Expected a quantized instruct model for Android');
  assert.ok(model.sizeMb <= 800, 'Expected the model to be small enough for phone use');
});

test('requestHealthTips falls back to an offline insight set when no remote endpoint is configured', async () => {
  const tips = await requestHealthTips({
    date: '2026-08-29',
    sleep: 5,
    water: 4,
    movement: 12,
    screenTime: 180,
    recovery: 3,
    mood: 2,
    stress: 3,
    focus: 3,
    social: 2,
    note: 'I felt drained and needed support.',
  });

  assert.ok(Array.isArray(tips), 'Expected an array of tips');
  assert.ok(tips.length >= 3, 'Expected at least three tips');
  assert.ok(tips.every((tip) => typeof tip === 'string'), 'Expected every tip to be a string');
});

test('requestHealthTips can parse a local llama.cpp server response', async () => {
  const originalFetch = globalThis.fetch;
  const originalEndpoint = process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT;
  const originalLocalModelPath = process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH;
  process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT = 'http://127.0.0.1:8080/completion';
  delete process.env.EXPO_PUBLIC_AI_ENDPOINT;

  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      content: '1. Keep tonight gentle and aim for an earlier bedtime.\n2. Add a glass of water before your next meal.\n3. Try a 10-minute walk to reset your energy.',
    }),
  }) as Response;

  try {
    const tips = await requestHealthTips({
      date: '2026-08-29',
      sleep: 5,
      water: 4,
      movement: 12,
      screenTime: 180,
      recovery: 3,
      mood: 2,
      stress: 3,
      focus: 3,
      social: 2,
      note: 'I felt drained and needed support.',
    });

    assert.deepEqual(tips.slice(0, 3), [
      'Keep tonight gentle and aim for an earlier bedtime.',
      'Add a glass of water before your next meal.',
      'Try a 10-minute walk to reset your energy.',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEndpoint === undefined) delete process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT;
    else process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT = originalEndpoint;
    if (originalLocalModelPath === undefined) delete process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH;
    else process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH = originalLocalModelPath;
  }
});

test('requestHealthTips defaults to the bundled Android llama.cpp endpoint when no env vars are set', async () => {
  const originalFetch = globalThis.fetch;
  const originalEndpoint = process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT;
  const originalLocalModelPath = process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH;
  const originalRemote = process.env.EXPO_PUBLIC_AI_ENDPOINT;
  delete process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT;
  delete process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH;
  delete process.env.EXPO_PUBLIC_AI_ENDPOINT;

  let requestedUrl = '';
  globalThis.fetch = async (input: RequestInfo | URL) => {
    requestedUrl = String(input);
    return {
      ok: true,
      json: async () => ({
        content: '1. Sleep sooner tonight.\n2. Drink water before lunch.\n3. Take a ten-minute walk.',
      }),
    } as Response;
  };

  try {
    const tips = await requestHealthTips({
      date: '2026-08-29',
      sleep: 5,
      water: 4,
      movement: 12,
      screenTime: 180,
      recovery: 3,
      mood: 2,
      stress: 3,
      focus: 3,
      social: 2,
      note: 'I felt drained and needed support.',
    });

    assert.equal(requestedUrl, 'http://127.0.0.1:8080/completion');
    assert.deepEqual(tips, [
      'Sleep sooner tonight.',
      'Drink water before lunch.',
      'Take a ten-minute walk.',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEndpoint === undefined) delete process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT;
    else process.env.EXPO_PUBLIC_LLAMA_CPP_ENDPOINT = originalEndpoint;
    if (originalLocalModelPath === undefined) delete process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH;
    else process.env.EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH = originalLocalModelPath;
    if (originalRemote === undefined) delete process.env.EXPO_PUBLIC_AI_ENDPOINT;
    else process.env.EXPO_PUBLIC_AI_ENDPOINT = originalRemote;
  }
});

test('buildLocalModelCatalog exposes a bundle of tiny Android-friendly llama.cpp models', () => {
  const catalog = buildLocalModelCatalog();

  assert.ok(Array.isArray(catalog), 'Expected a model catalog');
  assert.ok(catalog.length >= 2, 'Expected multiple Android-friendly model options');
  assert.ok(catalog.every((model) => model.name.length > 0 && model.sizeMb > 0), 'Each model should have valid metadata');
});
