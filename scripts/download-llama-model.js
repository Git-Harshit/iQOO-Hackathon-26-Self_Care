const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const targetDir = path.join(__dirname, '..', 'assets', 'models', 'llama.cpp');
const modelName = 'llama-3.2-1b-instruct-q4_k_m.gguf';
const sourceUrl = 'https://huggingface.co/ggml-org/llama-3.2-1b-instruct-q4_k_m.gguf/resolve/main/llama-3.2-1b-instruct-q4_k_m.gguf';

fs.mkdirSync(targetDir, { recursive: true });
const targetPath = path.join(targetDir, modelName);

if (fs.existsSync(targetPath)) {
  console.log(`Model already exists: ${targetPath}`);
  process.exit(0);
}

console.log(`Downloading ${modelName} to ${targetPath}...`);

try {
  execSync(`curl -L "${sourceUrl}" -o "${targetPath}"`, { stdio: 'inherit' });
  console.log('Model download complete.');
} catch (error) {
  console.error('Failed to download the llama.cpp model. Install curl or use a different download method.');
  console.error(error.message);
  process.exit(1);
}
