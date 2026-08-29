# self-care

A wellness journaling app with on-device insight generation using small llama.cpp models.

## Local Android LLM setup

This app supports a local llama.cpp inference flow for Android. The recommended path is a tiny quantized GGUF model such as `Llama 3.2 1B Instruct Q4_K_M`.

### 1) Install deps

```bash
npm install
```

### 2) Download a tiny GGUF model

```bash
npm run download:llama
```

This writes a model into:

```text
assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf
```

### 3) Run llama.cpp locally on Android

Use a local native runner or llama.cpp server on-device and expose an HTTP endpoint such as:

```text
http://127.0.0.1:8080/completion
```

Then export:

```bash
EXPO_PUBLIC_LLAMA_CPP_ENDPOINT=http://127.0.0.1:8080/completion
EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH=./assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf
```

### 4) Start the app

```bash
npx expo start --android
```

## Model recommendation

- Best default: `Llama 3.2 1B Instruct Q4_K_M` (~740 MB)
- Lower-memory fallback: `TinyLlama 1.1B Chat Q4_0` (~620 MB)
- Higher quality fallback: `Qwen2.5 1.5B Instruct Q4_K_M` (~980 MB)

## Notes

- Keep the prompt constrained to short, non-diagnostic wellness hints.
- Run inference only after explicit user opt-in.
- If no local model or endpoint is configured, the app falls back to a safe offline heuristic generator.
