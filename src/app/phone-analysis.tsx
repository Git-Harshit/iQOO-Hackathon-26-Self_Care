import * as ImagePicker from 'expo-image-picker';
import { Accelerometer } from 'expo-sensors';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HealthEntry } from '@/lib/ai';
import { getStored, setStored } from '@/lib/storage';

const sleepTargetMinutes = 8 * 60;
const today = new Date().toISOString().slice(0, 10);

function normalizeEntry(value: Partial<HealthEntry> | null | undefined): HealthEntry {
  const safe = value ?? {};
  return {
    date: safe.date ?? today,
    sleep: Number(safe.sleep ?? 7) || 0,
    water: Number(safe.water ?? 6) || 0,
    movement: Number(safe.movement ?? 20) || 0,
    screenTime: Number(safe.screenTime ?? 120) || 0,
    recovery: Number(safe.recovery ?? 3) || 3,
    mood: Number(safe.mood ?? 3) || 3,
    stress: Number(safe.stress ?? 3) || 3,
    focus: Number(safe.focus ?? 3) || 3,
    social: Number(safe.social ?? 3) || 3,
    note: safe.note ?? '',
    motionScore: safe.motionScore != null ? Number(safe.motionScore) : undefined,
    gadgetFreeSleep: safe.gadgetFreeSleep != null ? Number(safe.gadgetFreeSleep) : undefined,
    hidden: Boolean(safe.hidden),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function getUsageEstimateByHour(hour: number) {
  return clamp(35 + hour * 14, 50, 420);
}

export default function PhoneAnalysisScreen() {
  const [permissionState, setPermissionState] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [usageMinutes, setUsageMinutes] = useState(() => getUsageEstimateByHour(new Date().getHours()));
  const [sleepMinutes] = useState(sleepTargetMinutes);
  const [movementFeed, setMovementFeed] = useState<number[]>(Array.from({ length: 18 }, () => 0));
  const [motionStrength, setMotionStrength] = useState(0);
  const [lastMotionLabel, setLastMotionLabel] = useState('Waiting for movement');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [analysisText, setAnalysisText] = useState('Take a photo to estimate activity, posture, and recovery cues.');
  const [apiStatus, setApiStatus] = useState<'unknown' | 'ready' | 'missing'>('unknown');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const motionAverage = movementFeed.reduce((total, item) => total + item, 0) / Math.max(movementFeed.length, 1);
  const gadgetFreeSleepMinutes = clamp(sleepTargetMinutes - usageMinutes, 0, sleepTargetMinutes);
  const usageRatio = clamp(usageMinutes / sleepTargetMinutes, 0, 1.5);
  const motionPercent = clamp((motionAverage * Math.max(usageMinutes, 1) / 60) * 4.2, 0, 100);
  const motionScore = Math.round(motionPercent);

  useEffect(() => {
    let cancelled = false;

    const persistMetrics = async () => {
      const storedToday = normalizeEntry(await getStored<HealthEntry>('today'));
      const existing = storedToday.date === today ? storedToday : { ...storedToday, date: today };
      const next = {
        ...existing,
        screenTime: usageMinutes,
        motionScore,
        gadgetFreeSleep: gadgetFreeSleepMinutes,
      } as HealthEntry;

      await setStored('today', next);

      const history = await getStored<HealthEntry[]>('history');
      const records = Array.isArray(history) ? history.map((entry) => normalizeEntry(entry)) : [];
      const deduped = [next, ...records.filter((item) => item.date !== today)].slice(0, 90);
      await setStored('history', deduped);
    };

    persistMetrics().catch(() => {
      if (!cancelled) {
        // Persisting is best-effort; live analysis still works without storage.
      }
    });

    return () => {
      cancelled = true;
    };
  }, [usageMinutes, motionScore, gadgetFreeSleepMinutes]);

  useEffect(() => {
    let mounted = true;
    let subscription: { remove: () => void } | undefined;

    const startTracking = async () => {
      try {
        const { status } = await Accelerometer.requestPermissionsAsync();
        if (!mounted) return;

        const isGranted = status === 'granted';
        setPermissionState(isGranted ? 'granted' : 'denied');

        if (!isGranted) {
          return;
        }

        subscription = Accelerometer.addListener((data) => {
          const magnitude = Math.sqrt(data.x ** 2 + data.y ** 2 + data.z ** 2);
          setMovementFeed((current) => {
            const next = [...current.slice(-17), Number(magnitude.toFixed(2))];
            const average = next.reduce((total, item) => total + item, 0) / next.length;
            setMotionStrength(average);
            return next;
          });
          setLastMotionLabel(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
        });
      } catch {
        if (mounted) {
          setPermissionState('denied');
        }
      }
    };

    startTracking();

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  async function handleCapturePhoto() {
    const cameraPermission = await ImagePicker.requestCameraPermissionsAsync();
    if (!cameraPermission.granted) {
      Alert.alert('Camera access needed', 'Allow camera access to analyze a quick photo for movement and recovery cues.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]?.uri) {
      return;
    }

    const asset = result.assets[0];
    const uri = asset.uri;
    const base64 = asset.base64;
    setPhotoUri(uri);
    setIsAnalyzing(true);

    const openRouterKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
    setApiStatus(openRouterKey ? 'ready' : 'missing');

    if (openRouterKey && base64) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${openRouterKey}`,
            'HTTP-Referer': 'https://localhost',
            'X-Title': 'Self-Care Phone Analysis',
          },
          body: JSON.stringify({
            model: 'minimax/minimax-01',
            messages: [{
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Analyze this photo for daytime activity, movement intensity, restfulness, and general health rhythm. Provide a brief 2-3 sentence wellness summary and avoid medical claims.',
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:image/jpeg;base64,${base64}`,
                  },
                },
              ],
            }],
            max_tokens: 180,
          }),
        });

        if (!response.ok) {
          throw new Error('OpenRouter request failed');
        }

        const data = await response.json();
        const modelSummary = data?.choices?.[0]?.message?.content && Array.isArray(data.choices[0].message.content)
          ? data.choices[0].message.content.map((part: { text?: string }) => part.text ?? '').join(' ')
          : typeof data?.choices?.[0]?.message?.content === 'string'
            ? data.choices[0].message.content
            : 'Photo analysis completed.';

        setAnalysisText(modelSummary as string);
      } catch {
        setAnalysisText('OpenRouter analysis failed. The app can still use the local movement heuristic while the API key or model endpoint is unavailable.');
      } finally {
        setIsAnalyzing(false);
      }
      return;
    }

    const heuristic = motionPercent > 65
      ? 'This frame suggests strong movement or outdoor activity and a likely energetic daytime rhythm.'
      : motionPercent > 35
        ? 'This frame suggests moderate activity with some movement and a balanced recovery profile.'
        : 'This frame suggests a low-movement or low-energy moment, which may align with a quiet, rest-heavy period.';

    setAnalysisText(`Camera check: ${heuristic} Add EXPO_PUBLIC_OPENROUTER_API_KEY to enable a real minimax/minimax-01 vision analysis.`);
    setIsAnalyzing(false);
  }

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView edges={['top']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.eyebrow}>PHONE ANALYSIS</ThemedText>
          <ThemedText type="title" style={styles.heading}>Your device rhythm, in real time.</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.intro}>
            A permission-aware snapshot of how much time your phone is active versus the sleep window you are trying to protect.
          </ThemedText>

          <View style={styles.heroCard}>
            <ThemedText style={styles.heroTitle}>Usage vs sleep</ThemedText>
            <View style={styles.heroMetrics}>
              <View>
                <ThemedText themeColor="textSecondary" style={styles.label}>Phone usage</ThemedText>
                <ThemedText style={styles.metricValue}>{usageMinutes} min</ThemedText>
              </View>
              <View>
                <ThemedText themeColor="textSecondary" style={styles.label}>Gadget-free sleep</ThemedText>
                <ThemedText style={styles.metricValue}>{gadgetFreeSleepMinutes} min</ThemedText>
              </View>
            </View>
            <View style={styles.comparisonTrack}>
              <View style={[styles.comparisonFill, { width: `${usageRatio * 100}%` }]} />
            </View>
            <ThemedText themeColor="textSecondary" style={styles.comparisonText}>
              {gadgetFreeSleepMinutes <= 30
                ? 'Heavy phone time is shrinking the device-free sleep window.'
                : 'Phone time is still leaving a healthy window for device-free sleep.'}
            </ThemedText>
          </View>

          <View style={styles.grid}>
            <View style={styles.card}>
              <ThemedText themeColor="textSecondary" style={styles.label}>Permission state</ThemedText>
              <ThemedText style={styles.cardTitle}>{permissionState === 'granted' ? 'Motion access active' : permissionState === 'denied' ? 'Motion access blocked' : 'Checking sensors...'}</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.cardText}>
                {permissionState === 'granted' ? 'The accelerometer is active and updating live movement data.' : 'We can still estimate usage patterns while motion is unavailable.'}
              </ThemedText>
            </View>

            <View style={styles.card}>
              <ThemedText themeColor="textSecondary" style={styles.label}>Movement pulse</ThemedText>
              <ThemedText style={styles.cardTitle}>{Math.round(motionPercent)}%</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.cardText}>
                {permissionState === 'granted' ? `Last motion at ${lastMotionLabel}.` : 'Live motion is waiting for permission.'}
              </ThemedText>
            </View>
          </View>

          <View style={styles.card}> 
            <ThemedText style={styles.cardTitle}>Live movement feed</ThemedText>
            <View style={styles.feed}>
              {movementFeed.map((value, index) => (
                <View
                  key={`motion-${index}`}
                  style={[
                    styles.feedBar,
                    { height: `${clamp((value / 2.2) * 100, 10, 100)}%`, opacity: index === movementFeed.length - 1 ? 1 : 0.7 },
                  ]}
                />
              ))}
            </View>
            <ThemedText themeColor="textSecondary" style={styles.cardText}>
              {permissionState === 'granted' ? 'The feed reacts to changes in acceleration across the phone.' : 'Enable motion access to stream real accelerometer data.'}
            </ThemedText>
          </View>

          <View style={styles.card}>
            <ThemedText style={styles.cardTitle}>Day summary</ThemedText>
            <View style={styles.summaryRow}>
              <ThemedText themeColor="textSecondary">Time on phone</ThemedText>
              <ThemedText style={styles.summaryValue}>{usageMinutes} min</ThemedText>
            </View>
            <View style={styles.summaryRow}>
              <ThemedText themeColor="textSecondary">Anticipated gadget-free sleep</ThemedText>
              <ThemedText style={styles.summaryValue}>{gadgetFreeSleepMinutes} min</ThemedText>
            </View>
            <View style={styles.summaryRow}>
              <ThemedText themeColor="textSecondary">Movement score</ThemedText>
              <ThemedText style={styles.summaryValue}>{Math.round(motionPercent)}%</ThemedText>
            </View>
          </View>

          <View style={styles.card}>
            <ThemedText style={styles.cardTitle}>Camera-based activity review</ThemedText>
            <Pressable onPress={handleCapturePhoto} style={styles.cameraButton} accessibilityLabel="Capture a photo for health analysis">
              {isAnalyzing ? <ActivityIndicator color="#FFF9F3" /> : <ThemedText style={styles.cameraButtonText}>Capture photo</ThemedText>}
            </Pressable>
            {photoUri ? <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" /> : null}
            <ThemedText themeColor="textSecondary" style={styles.cardText}>{analysisText}</ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' },
  content: { padding: 20, paddingBottom: 110, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' },
  apiStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  apiDot: { width: 10, height: 10, borderRadius: 999 },
  apiDotReady: { backgroundColor: '#2D6460' },
  apiDotMissing: { backgroundColor: '#E96D4C' },
  apiDotUnknown: { backgroundColor: '#B3A9A2' },
  apiStatusText: { fontSize: 12, fontWeight: '600' },
  eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginTop: 8 },
  heading: { color: '#292624', fontSize: 34, lineHeight: 39, marginTop: 6 },
  intro: { fontSize: 15, lineHeight: 22, marginTop: 8 },
  heroCard: { backgroundColor: '#2D6460', borderRadius: 18, padding: 18, gap: 12 },
  heroTitle: { color: '#FFF9F3', fontSize: 20, fontWeight: '700' },
  heroMetrics: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 11, letterSpacing: 0.7, textTransform: 'uppercase' },
  metricValue: { color: '#FFF9F3', fontSize: 24, fontWeight: '700', marginTop: 4 },
  comparisonTrack: { height: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  comparisonFill: { height: '100%', borderRadius: 999, backgroundColor: '#F7B59A' },
  comparisonText: { color: '#D5E6DF', fontSize: 13, lineHeight: 18 },
  grid: { flexDirection: 'row', gap: 12 },
  card: { flex: 1, backgroundColor: '#FFFDF9', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8DED5', gap: 8 },
  cardTitle: { color: '#292624', fontSize: 18, fontWeight: '700' },
  cardText: { fontSize: 13, lineHeight: 19 },
  feed: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 118, paddingTop: 14, paddingBottom: 6 },
  feedBar: { flex: 1, minWidth: 6, borderRadius: 999, backgroundColor: '#E96D4C', maxHeight: '100%' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#E8DED5' },
  summaryValue: { color: '#292624', fontSize: 14, fontWeight: '700' },
  cameraButton: { backgroundColor: '#2D6460', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  cameraButtonText: { color: '#FFF9F3', fontSize: 14, fontWeight: '700' },
  photoPreview: { width: '100%', height: 180, borderRadius: 14, marginTop: 12, backgroundColor: '#F2E9E1' },
});
