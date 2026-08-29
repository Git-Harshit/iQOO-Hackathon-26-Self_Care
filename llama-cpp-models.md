# llama.cpp model bundle for Android insight generation

This app is ready to target small on-device LLMs via llama.cpp for generating gentle, personalized coping insights locally on an Android phone.

## Recommended model

Use a tiny quantized instruct model such as:

- Llama 3.2 1B Instruct Q4_K_M
- Source: https://huggingface.co/ggml-org/llama-3.2-1b-instruct-q4_k_m.gguf
- Approx size: ~740 MB
- Best fit for modern Android arm64 devices with 6–8 GB RAM

## Fallback model

- TinyLlama 1.1B Chat Q4_0
- Approx size: ~620 MB
- Better for lower-memory or older devices

## Bundle layout

Place the selected model inside a local assets directory such as:

- assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf

## Run with llama.cpp

The app looks for a local model path in the environment variable:

- EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH

Example:

```bash
EXPO_PUBLIC_LOCAL_LLM_MODEL_PATH=./assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf
```

The selected runtime command is:

```bash
./llama-cli -m ./assets/models/llama.cpp/llama-3.2-1b-instruct-q4_k_m.gguf -p "Give three short wellness tips..." -n 256 -c 4096 -ngl 0
```

## Phone-ready guidance

- Prefer Q4_K_M or Q4_0 quantization.
- Keep the model under ~1 GB for easier APK / asset distribution.
- Run inference on-device only after the user opts in.
- Keep the prompt and output constrained to brief wellness advice, not diagnostic medical claims.
- Use the local model as a secondary path behind a remote endpoint when available.

## Integration notes

The app already exposes the model metadata and prompt builder in `src/lib/ai.ts` so you can swap a local llama.cpp executor behind `requestHealthTips()` with minimal code changes.
