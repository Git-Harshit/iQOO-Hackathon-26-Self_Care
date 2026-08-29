import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HealthEntry } from '@/lib/ai';
import { getStored, setStored } from '@/lib/storage';

const moodLabels = ['Low', 'Tender', 'Okay', 'Good', 'Bright'];

export default function HistoryScreen() {
  const [history, setHistory] = useState<HealthEntry[]>([]);
  const [hiddenDates, setHiddenDates] = useState<string[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getStored<HealthEntry[]>('history'), getStored<HealthEntry>('today'), getStored<string[]>('hidden-history')]).then(([stored, today, hidden]) => {
      const records = stored ?? [];
      setHistory(today && !records.some((item) => item.date === today.date) ? [today, ...records] : records);
      setHiddenDates(hidden ?? []);
      setLoading(false);
    });

  }, []);

  async function toggleHidden(date: string) {
    const next = hiddenDates.includes(date) ? hiddenDates.filter((item) => item !== date) : [...hiddenDates, date];
    setHiddenDates(next);
    await setStored('hidden-history', next);
  }

  const visibleHistory = history.filter((entry) => showHidden || !hiddenDates.includes(entry.date));
  const hiddenCount = history.filter((entry) => hiddenDates.includes(entry.date)).length;

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText style={styles.eyebrow}>LOOKING BACK</ThemedText>
          <View style={styles.headingRow}><ThemedText type="title" style={styles.heading}>Your history.</ThemedText><Pressable accessibilityLabel={showHidden ? 'Hide hidden entries' : 'Show hidden entries'} onPress={() => setShowHidden(!showHidden)} style={styles.filterButton}><SymbolView name={showHidden ? 'eye' : 'eye.slash'} tintColor="#2D6460" size={18} /><ThemedText style={styles.filterText}>{showHidden ? 'Hide' : 'Hidden'}{hiddenCount > 0 ? ` ${hiddenCount}` : ''}</ThemedText></Pressable></View>
          <ThemedText themeColor="textSecondary" style={styles.intro}>A quiet record of the details you chose to notice.</ThemedText>
          {loading ? <ActivityIndicator color="#E96D4C" style={styles.loader} /> : visibleHistory.length === 0 ? <View style={styles.empty}><SymbolView name="calendar" tintColor="#2D6460" size={26} /><ThemedText style={styles.emptyTitle}>{hiddenCount > 0 ? 'Your entries are hidden' : 'No check-ins yet'}</ThemedText><ThemedText themeColor="textSecondary" style={styles.emptyBody}>{hiddenCount > 0 ? 'Use the eye control above to show them again.' : 'Your saved daily inputs will appear here.'}</ThemedText></View> : visibleHistory.map((entry) => <HistoryCard key={entry.date} entry={entry} hidden={hiddenDates.includes(entry.date)} onToggle={() => toggleHidden(entry.date)} />)}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function HistoryCard({ entry, hidden, onToggle }: { entry: HealthEntry; hidden: boolean; onToggle: () => void }) {
  const date = new Date(`${entry.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  return <View style={styles.card}><View style={styles.cardHeader}><ThemedText style={styles.date}>{date}</ThemedText><View style={styles.cardActions}><View style={styles.mood}><ThemedText style={styles.moodDot}>{entry.mood}</ThemedText><ThemedText themeColor="textSecondary">{moodLabels[entry.mood - 1]}</ThemedText></View><Pressable accessibilityLabel={hidden ? `Show ${date}` : `Hide ${date}`} onPress={onToggle} style={styles.eyeButton}><SymbolView name={hidden ? 'eye' : 'eye.slash'} tintColor="#2D6460" size={17} /></Pressable></View></View><View style={styles.metrics}><Metric label="Sleep" value={`${entry.sleep}h`} /><Metric label="Water" value={`${entry.water} glasses`} /><Metric label="Move" value={`${entry.movement} min`} /></View>{entry.note ? <ThemedText themeColor="textSecondary" style={styles.note}>{entry.note}</ThemedText> : null}</View>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}><ThemedText themeColor="textSecondary" style={styles.metricLabel}>{label}</ThemedText><ThemedText style={styles.metricValue}>{value}</ThemedText></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' }, content: { padding: 22, paddingBottom: 110, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' }, eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginTop: 8 }, headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, heading: { color: '#292624', fontSize: 38, lineHeight: 42, marginTop: -4 }, intro: { fontSize: 16, lineHeight: 24, marginBottom: 5 }, filterButton: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 9, borderRadius: 18, backgroundColor: '#E7F0E9' }, filterText: { color: '#2D6460', fontSize: 12, fontWeight: '700' }, loader: { marginTop: 40 }, empty: { alignItems: 'center', gap: 8, padding: 42, backgroundColor: '#E7F0E9', borderRadius: 16, marginTop: 10 }, emptyTitle: { color: '#294B47', fontSize: 18, fontWeight: '700' }, emptyBody: { fontSize: 14 }, card: { backgroundColor: '#FFFDF9', borderRadius: 16, borderWidth: 1, borderColor: '#E8DED5', padding: 17, gap: 15 }, cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, cardActions: { flexDirection: 'row', alignItems: 'center', gap: 12 }, eyeButton: { padding: 5 }, date: { color: '#292624', fontSize: 17, fontWeight: '700' }, mood: { flexDirection: 'row', alignItems: 'center', gap: 7 }, moodDot: { width: 25, height: 25, borderRadius: 13, overflow: 'hidden', textAlign: 'center', paddingTop: 3, backgroundColor: '#E96D4C', color: '#FFF9F3', fontSize: 12, fontWeight: '700' }, metrics: { flexDirection: 'row', gap: 10 }, metric: { flex: 1, backgroundColor: '#F7F2EC', borderRadius: 10, padding: 10 }, metricLabel: { fontSize: 11 }, metricValue: { color: '#292624', fontSize: 14, fontWeight: '700', marginTop: 4 }, note: { borderTopWidth: 1, borderTopColor: '#E8DED5', paddingTop: 12, fontSize: 14, lineHeight: 20 },
});
