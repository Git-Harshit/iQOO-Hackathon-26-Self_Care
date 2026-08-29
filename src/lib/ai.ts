export type HealthEntry = {
  date: string;
  sleep: number;
  water: number;
  movement: number;
  mood: number;
  note: string;
};

type TipsResponse = { tips: string[] };

export async function requestHealthTips(entry: HealthEntry): Promise<string[]> {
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

  const tips: string[] = [];
  if (entry.sleep < 7) tips.push('Protect a little more wind-down time tonight; your body may need extra recovery.');
  if (entry.water < 6) tips.push('Keep water visible and take a few easy sips with your next meal.');
  if (entry.movement < 20) tips.push('A gentle ten-minute walk or stretch could be a kind reset for your energy.');
  if (entry.mood <= 2) tips.push('Make space for one low-pressure thing that usually helps you feel supported.');
  if (tips.length < 3) tips.push('Your basics look steady. Notice what helped today and make it easy to repeat tomorrow.');
  return tips.slice(0, 3);
}

function buildPrompt(entry: HealthEntry) {
  return `Give three short, practical, non-diagnostic wellness tips based on this daily check-in: sleep ${entry.sleep} hours, water ${entry.water} glasses, movement ${entry.movement} minutes, mood ${entry.mood}/5, note: ${entry.note || 'none'}.`;
}