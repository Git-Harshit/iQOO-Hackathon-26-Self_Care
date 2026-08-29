import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HealthEntry, requestHealthTips } from '@/lib/ai';
import { useGoogleAuth } from '@/lib/auth';
import { getStored, setStored } from '@/lib/storage';

const today = new Date().toISOString().slice(0, 10);
const initialEntry: HealthEntry = { date: today, sleep: 7, water: 6, movement: 20, mood: 3, note: '' };
const moodLabels = ['Low', 'Tender', 'Okay', 'Good', 'Bright'];

export default function HomeScreen() {
  const [entry, setEntry] = useState<HealthEntry>(initialEntry);
  const [tips, setTips] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const auth = useGoogleAuth();
  const signedIn = auth.response?.type === 'success';

  useEffect(() => {
    getStored<HealthEntry>('today').then((stored) => {
      if (stored?.date === today) setEntry(stored);
      setLoading(false);
    });
  }, []);

  async function saveEntry(next: HealthEntry) {
    setEntry(next);
    setSaving(true);
    await setStored('today', next);
    const history = (await getStored<HealthEntry[]>('history')) ?? [];
    await setStored('history', [next, ...history.filter((item) => item.date !== next.date)].slice(0, 90));
    setSaving(false);
    setMessage('Saved locally');
  }

  async function getTips() {
    setAsking(true);
    setMessage('');
    try {
      setTips(await requestHealthTips(entry));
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
            <View>
              <ThemedText style={styles.eyebrow}>SATURDAY, AUGUST 29</ThemedText>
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
          <View style={styles.moodPanel}>
            <View style={styles.sectionTitle}><ThemedText style={styles.cardTitle}>How is your energy?</ThemedText><ThemedText themeColor="textSecondary">{moodLabels[entry.mood - 1]}</ThemedText></View>
            <View style={styles.moodRow}>{moodLabels.map((label, index) => <Pressable key={label} accessibilityLabel={`Mood ${label}`} onPress={() => saveEntry({ ...entry, mood: index + 1 })} style={[styles.moodDot, entry.mood === index + 1 && styles.moodSelected]}><ThemedText style={[styles.moodNumber, entry.mood === index + 1 && styles.moodNumberSelected]}>{index + 1}</ThemedText></Pressable>)}</View>
            <View style={styles.moodScale}><ThemedText themeColor="textSecondary">Needs care</ThemedText><ThemedText themeColor="textSecondary">Feeling full</ThemedText></View>
          </View>
          <ThemedText style={[styles.cardTitle, styles.noteLabel]}>Anything worth remembering?</ThemedText>
          <TextInput value={entry.note} onChangeText={(note) => saveEntry({ ...entry, note })} placeholder="A thought, a win, a feeling..." placeholderTextColor="#9B938C" multiline style={styles.noteInput} />
          <View style={styles.tipsHeader}><View><ThemedText type="subtitle" style={styles.sectionHeading}>Your next small step</ThemedText><ThemedText themeColor="textSecondary">Personalized from today&apos;s check-in.</ThemedText></View><View style={styles.spark}><ThemedText style={styles.sparkText}>*</ThemedText></View></View>
          {tips.length > 0 && <View style={styles.tipsList}>{tips.map((tip, index) => <View key={tip} style={styles.tipRow}><ThemedText style={styles.tipIndex}>0{index + 1}</ThemedText><ThemedText style={styles.tipText}>{tip}</ThemedText></View>)}</View>}
          <Pressable onPress={getTips} disabled={asking} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}><SymbolView name="sparkles" tintColor="#FFF9F3" size={18} /><ThemedText style={styles.primaryText}>{asking ? 'Thinking...' : 'Generate gentle tips'}</ThemedText></Pressable>
          <ThemedText style={styles.disclaimer}>Wellness guidance, not medical advice.</ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function MetricCard({ icon, label, value, hint, onMinus, onPlus }: { icon: 'bed.double.fill' | 'drop.fill' | 'figure.walk'; label: string; value: string; hint: string; onMinus: () => void; onPlus: () => void }) {
  return <View style={styles.metricCard}><View style={styles.metricTop}><SymbolView name={icon} tintColor="#E96D4C" size={19} /><ThemedText style={styles.metricLabel}>{label}</ThemedText></View><ThemedText style={styles.metricValue}>{value}</ThemedText><ThemedText themeColor="textSecondary" style={styles.metricHint}>{hint}</ThemedText><View style={styles.stepper}><Pressable onPress={onMinus} style={styles.stepButton}><ThemedText style={styles.stepText}>-</ThemedText></Pressable><Pressable onPress={onPlus} style={styles.stepButton}><ThemedText style={styles.stepText}>+</ThemedText></Pressable></View></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' }, content: { padding: 20, paddingBottom: 110, gap: 20, maxWidth: 760, width: '100%', alignSelf: 'center' }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7F2EC' }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 8 }, eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginBottom: 8 }, heading: { color: '#292624', fontSize: 34, lineHeight: 39, maxWidth: 330 }, sun: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F5D98D', alignItems: 'center', justifyContent: 'center' }, sunText: { color: '#9E692F', fontSize: 30 }, heroStrip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#2D6460', padding: 18, borderRadius: 18, gap: 14 }, heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#3F7B74', alignItems: 'center', justifyContent: 'center' }, heroCopy: { flex: 1 }, heroTitle: { color: '#FFF9F3', fontSize: 18, fontWeight: '700', marginBottom: 3 }, heroSubtitle: { color: '#D5E6DF', fontSize: 13, lineHeight: 19 }, sectionTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }, sectionHeading: { color: '#292624', fontSize: 25, lineHeight: 30 }, saved: { color: '#E96D4C', fontSize: 12 }, grid: { flexDirection: 'row', gap: 10 }, metricCard: { flex: 1, backgroundColor: '#FFFDF9', borderRadius: 16, padding: 14, minHeight: 155, borderWidth: 1, borderColor: '#E8DED5' }, metricTop: { flexDirection: 'row', alignItems: 'center', gap: 7 }, metricLabel: { color: '#625B55', fontSize: 13, fontWeight: '600' }, metricValue: { color: '#292624', fontSize: 30, fontWeight: '700', marginTop: 16 }, metricHint: { fontSize: 12, marginTop: -3 }, stepper: { flexDirection: 'row', gap: 7, marginTop: 12 }, stepButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F2E9E1', alignItems: 'center', justifyContent: 'center' }, stepText: { color: '#E96D4C', fontSize: 20, lineHeight: 22 }, moodPanel: { backgroundColor: '#FFFDF9', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E8DED5', gap: 14 }, cardTitle: { color: '#292624', fontSize: 16, fontWeight: '700' }, moodRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 }, moodDot: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F2E9E1', alignItems: 'center', justifyContent: 'center' }, moodSelected: { backgroundColor: '#E96D4C' }, moodNumber: { color: '#8A7D73', fontWeight: '700' }, moodNumberSelected: { color: '#FFF9F3' }, moodScale: { flexDirection: 'row', justifyContent: 'space-between' }, noteLabel: { marginBottom: -10 }, noteInput: { minHeight: 82, borderRadius: 14, backgroundColor: '#FFFDF9', borderWidth: 1, borderColor: '#E8DED5', padding: 15, color: '#292624', fontSize: 15, textAlignVertical: 'top' }, tipsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, spark: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F5D98D', alignItems: 'center', justifyContent: 'center' }, sparkText: { color: '#9E692F', fontSize: 22 }, tipsList: { backgroundColor: '#E7F0E9', borderRadius: 16, padding: 16, gap: 14 }, tipRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' }, tipIndex: { color: '#2D6460', fontSize: 12, fontWeight: '700', paddingTop: 2 }, tipText: { color: '#294B47', fontSize: 14, lineHeight: 20, flex: 1 }, primaryButton: { minHeight: 52, borderRadius: 14, backgroundColor: '#E96D4C', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9 }, primaryText: { color: '#FFF9F3', fontSize: 15, fontWeight: '700' }, pressed: { opacity: 0.8 }, disclaimer: { color: '#9B938C', textAlign: 'center', fontSize: 11, marginTop: -7 },
  accountButton: { minHeight: 42, paddingHorizontal: 11, borderRadius: 21, backgroundColor: '#E7F0E9', flexDirection: 'row', alignItems: 'center', gap: 6 }, accountText: { color: '#2D6460', fontSize: 12, fontWeight: '700' },
});
