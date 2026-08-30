import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HealthEntry, InsightBundle, requestHealthInsights } from '@/lib/ai';
import { useGoogleAuth } from '@/lib/auth';
import { getStored, setStored } from '@/lib/storage';

const today = new Date().toISOString().slice(0, 10);
const initialEntry: HealthEntry = {
  date: today,
  sleep: 7,
  water: 6,
  movement: 20,
  screenTime: 120,
  recovery: 3,
  mood: 3,
  stress: 3,
  focus: 3,
  social: 3,
  note: '',
};
const moodLabels = ['Low', 'Tender', 'Okay', 'Good', 'Bright'];

function normalizeEntry(value: Partial<HealthEntry> | null | undefined): HealthEntry {
  const safe = value ?? {};
  return {
    date: safe.date ?? today,
    sleep: Number(safe.sleep ?? initialEntry.sleep) || 0,
    water: Number(safe.water ?? initialEntry.water) || 0,
    movement: Number(safe.movement ?? initialEntry.movement) || 0,
    screenTime: Number(safe.screenTime ?? initialEntry.screenTime) || 0,
    recovery: Number(safe.recovery ?? initialEntry.recovery) || 0,
    mood: Number(safe.mood ?? initialEntry.mood) || 1,
    stress: Number(safe.stress ?? initialEntry.stress) || 1,
    focus: Number(safe.focus ?? initialEntry.focus) || 1,
    social: Number(safe.social ?? initialEntry.social) || 1,
    note: safe.note ?? '',
    motionScore: safe.motionScore != null ? Number(safe.motionScore) : undefined,
    gadgetFreeSleep: safe.gadgetFreeSleep != null ? Number(safe.gadgetFreeSleep) : undefined,
  };
}

function normalizeHistoryEntries(value: Partial<HealthEntry>[] | null | undefined): HealthEntry[] {
  const records = Array.isArray(value) ? value : [];
  return records.map((item) => normalizeEntry(item)).filter((item) => !!item.date);
}

export default function HomeScreen() {
  const [entry, setEntry] = useState<HealthEntry>(initialEntry);
  const [insights, setInsights] = useState<InsightBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const auth = useGoogleAuth();
  const signedIn = auth.response?.type === 'success';

  useEffect(() => {
    getStored<HealthEntry>('today').then((stored) => {
      if (stored?.date === today) {
        setEntry(normalizeEntry(stored));
      } else {
        setEntry(initialEntry);
      }
      setLoading(false);
    });
  }, []);

  async function saveEntry(next: HealthEntry) {
    const normalized = normalizeEntry(next);
    setEntry(normalized);
    setSaving(true);
    await setStored('today', normalized);
    const history = normalizeHistoryEntries(await getStored<HealthEntry[]>('history'));
    const deduped = [normalized, ...history.filter((item) => item.date !== normalized.date)].slice(0, 90);
    await setStored('history', deduped);
    setSaving(false);
    setMessage('Saved locally');
  }

  async function getTips() {
    setAsking(true);
    setMessage('');
    try {
      setInsights(await requestHealthInsights(entry));
    } catch {
      setMessage('Could not reach the tips service');
    } finally {
      setAsking(false);
    }
  }

  if (loading) return <View style={styles.loading}><ActivityIndicator color="#E96D4C" /></View>;

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView edges={['top']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <ThemedText style={styles.eyebrow}>{today}</ThemedText>
              <ThemedText type="title" style={styles.heading}>A softer day starts here.</ThemedText>
            </View>
            <Pressable accessibilityLabel={signedIn ? 'Signed in with Google' : 'Sign in with Google'} onPress={() => auth.configured ? auth.signIn() : setMessage('Add EXPO_PUBLIC_GOOGLE_CLIENT_ID to enable Google sign-in')} style={styles.accountButton}>
              <SymbolView name={signedIn ? 'person.crop.circle.fill' : 'person.crop.circle'} tintColor="#2D6460" size={25} />
              <ThemedText style={styles.accountText}>{signedIn ? 'Signed in' : 'Sign in'}</ThemedText>
            </Pressable>
          </View>
          <View style={styles.heroStrip}>
            <View style={styles.heroIcon}><SymbolView name="heart.fill" tintColor="#F6E9DF" size={22} /></View>
            <View style={styles.heroCopy}>
              <ThemedText style={styles.heroTitle}>Check in with yourself</ThemedText>
              <ThemedText style={styles.heroSubtitle}>A few honest details help you see the pattern, not chase perfection.</ThemedText>
            </View>
          </View>
          <View style={styles.sectionTitle}><ThemedText type="subtitle" style={styles.sectionHeading}>Today&apos;s basics</ThemedText><ThemedText style={styles.saved}>{saving ? 'Saving...' : message}</ThemedText></View>
          <View style={styles.grid}>
            <MetricCard icon="bed.double.fill" label="Sleep" value={`${entry.sleep}h`} hint="hours" onMinus={() => saveEntry({ ...entry, sleep: Math.max(0, entry.sleep - 0.5) })} onPlus={() => saveEntry({ ...entry, sleep: Math.min(14, entry.sleep + 0.5) })} />
            <MetricCard icon="drop.fill" label="Water" value={`${entry.water}`} hint="glasses" onMinus={() => saveEntry({ ...entry, water: Math.max(0, entry.water - 1) })} onPlus={() => saveEntry({ ...entry, water: Math.min(20, entry.water + 1) })} />
            <MetricCard icon="figure.walk" label="Movement" value={`${entry.movement}`} hint="minutes" onMinus={() => saveEntry({ ...entry, movement: Math.max(0, entry.movement - 5) })} onPlus={() => saveEntry({ ...entry, movement: Math.min(240, entry.movement + 5) })} />
          </View>
          <View style={styles.grid}>
            <MetricCard icon="desktopcomputer" label="Screen" value={`${entry.screenTime}`} hint="minutes" onMinus={() => saveEntry({ ...entry, screenTime: Math.max(0, entry.screenTime - 15) })} onPlus={() => saveEntry({ ...entry, screenTime: Math.min(480, entry.screenTime + 15) })} />
            <MetricCard icon="bolt.fill" label="Recovery" value={`${entry.recovery}/5`} hint="energy" onMinus={() => saveEntry({ ...entry, recovery: Math.max(1, entry.recovery - 1) })} onPlus={() => saveEntry({ ...entry, recovery: Math.min(5, entry.recovery + 1) })} />
            <MetricCard icon="person.2.fill" label="Social" value={`${entry.social}/5`} hint="support" onMinus={() => saveEntry({ ...entry, social: Math.max(1, entry.social - 1) })} onPlus={() => saveEntry({ ...entry, social: Math.min(5, entry.social + 1) })} />
          </View>
          <View style={styles.moodPanel}>
            <View style={styles.sectionTitle}><ThemedText style={styles.cardTitle}>How is your energy?</ThemedText><ThemedText themeColor="textSecondary">{moodLabels[entry.mood - 1]}</ThemedText></View>
            <View style={styles.moodRow}>{moodLabels.map((label, index) => <Pressable key={label} accessibilityLabel={`Mood ${label}`} onPress={() => saveEntry({ ...entry, mood: index + 1 })} style={[styles.moodDot, entry.mood === index + 1 && styles.moodSelected]}><ThemedText style={[styles.moodNumber, entry.mood === index + 1 && styles.moodNumberSelected]}>{index + 1}</ThemedText></Pressable>)}</View>
            <View style={styles.moodScale}><ThemedText themeColor="textSecondary">Needs care</ThemedText><ThemedText themeColor="textSecondary">Feeling full</ThemedText></View>
          </View>
          <View style={styles.scalePanel}>
            <ScaleCard label="Stress" value={entry.stress} onChange={(value) => saveEntry({ ...entry, stress: value })} />
            <ScaleCard label="Focus" value={entry.focus} onChange={(value) => saveEntry({ ...entry, focus: value })} />
          </View>
          <ThemedText style={[styles.cardTitle, styles.noteLabel]}>Anything worth remembering?</ThemedText>
          <TextInput value={entry.note} onChangeText={(note) => saveEntry({ ...entry, note })} placeholder="A thought, a win, a feeling..." placeholderTextColor="#9B938C" multiline style={styles.noteInput} />
          <View style={styles.tipsHeader}><View><ThemedText type="subtitle" style={styles.sectionHeading}>Your next small step</ThemedText><ThemedText themeColor="textSecondary">Personalized from today&apos;s check-in.</ThemedText></View><View style={styles.spark}><ThemedText style={styles.sparkText}>*</ThemedText></View></View>
          {insights && <View style={styles.insightGroupWrap}>{(['physical', 'mental'] as const).map((group) => <InsightGroup key={group} title={insights[group].title} items={insights[group].items} improvements={insights[group].improvements} />)}</View>}
          <Pressable onPress={getTips} disabled={asking} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}><SymbolView name="sparkles" tintColor="#FFF9F3" size={18} /><ThemedText style={styles.primaryText}>{asking ? 'Thinking...' : 'Generate gentle tips'}</ThemedText></Pressable>
          <ThemedText style={styles.disclaimer}>Wellness guidance, not medical advice.</ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function MetricCard({ icon, label, value, hint, onMinus, onPlus }: { icon: 'bed.double.fill' | 'drop.fill' | 'figure.walk' | 'desktopcomputer' | 'bolt.fill' | 'person.2.fill'; label: string; value: string; hint: string; onMinus: () => void; onPlus: () => void }) {
  return <View style={styles.metricCard}><View style={styles.metricTop}><SymbolView name={icon} tintColor="#E96D4C" size={19} /><ThemedText style={styles.metricLabel}>{label}</ThemedText></View><ThemedText style={styles.metricValue}>{value}</ThemedText><ThemedText themeColor="textSecondary" style={styles.metricHint}>{hint}</ThemedText><View style={styles.stepper}><Pressable onPress={onMinus} style={styles.stepButton}><ThemedText style={styles.stepText}>-</ThemedText></Pressable><Pressable onPress={onPlus} style={styles.stepButton}><ThemedText style={styles.stepText}>+</ThemedText></Pressable></View></View>;
}

function ScaleCard({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <View style={styles.scaleCard}><ThemedText style={styles.cardTitle}>{label}</ThemedText><View style={styles.scaleRow}>{[1, 2, 3, 4, 5].map((level) => <Pressable key={level} onPress={() => onChange(level)} style={[styles.scaleDot, value === level && styles.scaleDotSelected]}><ThemedText style={[styles.scaleDotText, value === level && styles.scaleDotTextSelected]}>{level}</ThemedText></Pressable>)}</View></View>;
}

function InsightGroup({ title, items, improvements }: { title: string; items: string[]; improvements: string[] }) {
  return <View style={styles.insightGroup}><ThemedText type="subtitle" style={styles.sectionHeading}>{title}</ThemedText>{items.map((item, index) => <View key={`${title}-${item}`} style={styles.tipRow}><ThemedText style={styles.tipIndex}>0{index + 1}</ThemedText><ThemedText style={styles.tipText}>{item}</ThemedText></View>)}{improvements.length > 0 && <View style={styles.improvementBox}><ThemedText style={styles.improvementTitle}>Useful improvements</ThemedText>{improvements.map((item) => <ThemedText key={`${title}-imp-${item}`} style={styles.improvementText}>• {item}</ThemedText>)}</View>}</View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' },
  content: { padding: 20, paddingBottom: 110, gap: 20, maxWidth: 760, width: '100%', alignSelf: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7F2EC' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingTop: 8 },
  headerTitleWrap: { flex: 1, minWidth: 0 },
  eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginBottom: 8 },
  heading: { color: '#292624', fontSize: 34, lineHeight: 39, maxWidth: '100%' },
  heroStrip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2D6460', padding: 18, borderRadius: 18, gap: 14 },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#3F7B74', alignItems: 'center', justifyContent: 'center' },
  heroCopy: { flex: 1 },
  heroTitle: { color: '#FFF9F3', fontSize: 18, fontWeight: '700', marginBottom: 3 },
  heroSubtitle: { color: '#D5E6DF', fontSize: 13, lineHeight: 19 },
  sectionTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionHeading: { color: '#292624', fontSize: 25, lineHeight: 30 },
  saved: { color: '#E96D4C', fontSize: 12 },
  grid: { flexDirection: 'row', gap: 10 },
  metricCard: { flex: 1, backgroundColor: '#FFFDF9', borderRadius: 16, padding: 14, minHeight: 155, borderWidth: 1, borderColor: '#E8DED5' },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metricLabel: { color: '#625B55', fontSize: 13, fontWeight: '600' },
  metricValue: { color: '#292624', fontSize: 30, fontWeight: '700', marginTop: 16 },
  metricHint: { fontSize: 12, marginTop: -3 },
  stepper: { flexDirection: 'row', gap: 7, marginTop: 12 },
  stepButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F2E9E1', alignItems: 'center', justifyContent: 'center' },
  stepText: { color: '#292624', fontSize: 18, fontWeight: '700' },
  moodPanel: { backgroundColor: '#FFFDF9', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E8DED5' },
  moodRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 18 },
  moodDot: { flex: 1, height: 38, borderRadius: 12, backgroundColor: '#F2E9E1', alignItems: 'center', justifyContent: 'center' },
  moodSelected: { backgroundColor: '#E96D4C' },
  moodNumber: { color: '#292624', fontSize: 14, fontWeight: '700' },
  moodNumberSelected: { color: '#FFF9F3' },
  moodScale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  scalePanel: { flexDirection: 'row', gap: 10 },
  scaleCard: { flex: 1, backgroundColor: '#FFFDF9', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#E8DED5' },
  scaleRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
  scaleDot: { flex: 1, height: 28, borderRadius: 10, backgroundColor: '#F2E9E1', alignItems: 'center', justifyContent: 'center' },
  scaleDotSelected: { backgroundColor: '#2D6460' },
  scaleDotText: { color: '#292624', fontSize: 12, fontWeight: '700' },
  scaleDotTextSelected: { color: '#FFF9F3' },
  cardTitle: { color: '#292624', fontSize: 18, fontWeight: '700' },
  noteLabel: { marginTop: 2 },
  noteInput: { backgroundColor: '#FFFDF9', borderRadius: 14, borderWidth: 1, borderColor: '#E8DED5', padding: 14, minHeight: 90, color: '#292624', textAlignVertical: 'top', fontSize: 15 },
  tipsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  spark: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E7F0E9', alignItems: 'center', justifyContent: 'center' },
  sparkText: { color: '#2D6460', fontSize: 18, fontWeight: '700' },
  insightGroupWrap: { gap: 16 },
  insightGroup: { backgroundColor: '#FFFDF9', borderRadius: 16, borderWidth: 1, borderColor: '#E8DED5', padding: 16, gap: 10 },
  tipRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  tipIndex: { color: '#E96D4C', fontWeight: '700', width: 22 },
  tipText: { flex: 1, color: '#292624', fontSize: 14, lineHeight: 20 },
  improvementBox: { backgroundColor: '#F7F2EC', borderRadius: 12, padding: 12, gap: 6 },
  improvementTitle: { color: '#2D6460', fontSize: 13, fontWeight: '700', marginBottom: 2 },
  improvementText: { color: '#3A413F', fontSize: 13, lineHeight: 18 },
  primaryButton: { marginTop: 8, backgroundColor: '#E96D4C', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { opacity: 0.9 },
  primaryText: { color: '#FFF9F3', fontSize: 15, fontWeight: '700' },
  disclaimer: { fontSize: 11, color: '#7E7671', textAlign: 'center', marginTop: 8 },
  accountButton: { minHeight: 42, paddingHorizontal: 11, borderRadius: 21, backgroundColor: '#E7F0E9', flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  accountText: { color: '#2D6460', fontSize: 12, fontWeight: '700' },
});
