import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HealthEntry } from '@/lib/ai';
import { getStored } from '@/lib/storage';

const moodLabels = ['Low', 'Tender', 'Okay', 'Good', 'Bright'];

export default function HistoryScreen() {
  const [history, setHistory] = useState<HealthEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getStored<HealthEntry[]>('history'), getStored<HealthEntry>('today')]).then(([stored, today]) => {
      const records = stored ?? [];
      setHistory(today && !records.some((item) => item.date === today.date) ? [today, ...records] : records);
      setLoading(false);
    });
  }, []);

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText style={styles.eyebrow}>LOOKING BACK</ThemedText>
          <ThemedText type="title" style={styles.heading}>Your history.</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.intro}>A quiet record of the details you chose to notice.</ThemedText>
          {loading ? <ActivityIndicator color="#E96D4C" style={styles.loader} /> : history.length === 0 ? <View style={styles.empty}><SymbolView name="calendar" tintColor="#2D6460" size={26} /><ThemedText style={styles.emptyTitle}>No check-ins yet</ThemedText><ThemedText themeColor="textSecondary" style={styles.emptyBody}>Your saved daily inputs will appear here.</ThemedText></View> : history.map((entry) => <HistoryCard key={entry.date} entry={entry} />)}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function HistoryCard({ entry }: { entry: HealthEntry }) {
  const date = new Date(`${entry.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  return <View style={styles.card}><View style={styles.cardHeader}><ThemedText style={styles.date}>{date}</ThemedText><View style={styles.mood}><ThemedText style={styles.moodDot}>{entry.mood}</ThemedText><ThemedText themeColor="textSecondary">{moodLabels[entry.mood - 1]}</ThemedText></View></View><View style={styles.metrics}><Metric label="Sleep" value={`${entry.sleep}h`} /><Metric label="Water" value={`${entry.water} glasses`} /><Metric label="Move" value={`${entry.movement} min`} /></View>{entry.note ? <ThemedText themeColor="textSecondary" style={styles.note}>{entry.note}</ThemedText> : null}</View>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}><ThemedText themeColor="textSecondary" style={styles.metricLabel}>{label}</ThemedText><ThemedText style={styles.metricValue}>{value}</ThemedText></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' }, content: { padding: 22, paddingBottom: 110, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' }, eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginTop: 8 }, heading: { color: '#292624', fontSize: 38, lineHeight: 42, marginTop: -4 }, intro: { fontSize: 16, lineHeight: 24, marginBottom: 5 }, loader: { marginTop: 40 }, empty: { alignItems: 'center', gap: 8, padding: 42, backgroundColor: '#E7F0E9', borderRadius: 16, marginTop: 10 }, emptyTitle: { color: '#294B47', fontSize: 18, fontWeight: '700' }, emptyBody: { fontSize: 14 }, card: { backgroundColor: '#FFFDF9', borderRadius: 16, borderWidth: 1, borderColor: '#E8DED5', padding: 17, gap: 15 }, cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, date: { color: '#292624', fontSize: 17, fontWeight: '700' }, mood: { flexDirection: 'row', alignItems: 'center', gap: 7 }, moodDot: { width: 25, height: 25, borderRadius: 13, overflow: 'hidden', textAlign: 'center', paddingTop: 3, backgroundColor: '#E96D4C', color: '#FFF9F3', fontSize: 12, fontWeight: '700' }, metrics: { flexDirection: 'row', gap: 10 }, metric: { flex: 1, backgroundColor: '#F7F2EC', borderRadius: 10, padding: 10 }, metricLabel: { fontSize: 11 }, metricValue: { color: '#292624', fontSize: 14, fontWeight: '700', marginTop: 4 }, note: { borderTopWidth: 1, borderTopColor: '#E8DED5', paddingTop: 12, fontSize: 14, lineHeight: 20 },
});
