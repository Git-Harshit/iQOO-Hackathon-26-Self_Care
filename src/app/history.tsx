import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { HealthEntry } from '@/lib/ai';
import { getStored, setStored } from '@/lib/storage';

const moodLabels = ['Low', 'Tender', 'Okay', 'Good', 'Bright'];

function normalizeEntry(value: Partial<HealthEntry> | null | undefined): HealthEntry {
  const safe = value ?? {};
  return {
    date: safe.date ?? '',
    sleep: Number(safe.sleep ?? 0) || 0,
    water: Number(safe.water ?? 0) || 0,
    movement: Number(safe.movement ?? 0) || 0,
    screenTime: Number(safe.screenTime ?? 0) || 0,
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

function normalizeHistoryEntries(value: Partial<HealthEntry>[] | null | undefined): HealthEntry[] {
  const records = Array.isArray(value) ? value : [];
  return records.map((entry) => normalizeEntry(entry)).filter((entry) => !!entry.date);
}

export default function HistoryScreen() {
  const [history, setHistory] = useState<HealthEntry[]>([]);
  const [showHidden, setShowHidden] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    const [stored, today, legacyHidden] = await Promise.all([
      getStored<HealthEntry[]>('history'),
      getStored<HealthEntry>('today'),
      getStored<string[]>('hidden-history'),
    ]);

    const records = normalizeHistoryEntries(stored);
    const hiddenDates = Array.isArray(legacyHidden) ? legacyHidden.filter(Boolean) : [];
    const migrated = records.map((entry) => ({
      ...entry,
      hidden: entry.hidden ?? hiddenDates.includes(entry.date),
    }));

    const normalizedToday = today ? normalizeEntry(today) : null;
    const combined = normalizedToday && !migrated.some((item) => item.date === normalizedToday.date)
      ? [{ ...normalizedToday, hidden: Boolean(normalizedToday.hidden) }, ...migrated]
      : migrated;

    setHistory(combined);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadHistory();
    }, [loadHistory]),
  );

  async function toggleHidden(date: string) {
    const nextHistory = history.map((entry) => entry.date === date ? { ...entry, hidden: !Boolean(entry.hidden) } : entry);
    setHistory(nextHistory);
    await setStored('history', nextHistory);
    await setStored('hidden-history', nextHistory.filter((entry) => entry.hidden).map((entry) => entry.date));
  }

  const visibleHistory = history.filter((entry) => showHidden || !entry.hidden);
  const hiddenCount = history.filter((entry) => entry.hidden).length;

  return (
    <ThemedView style={styles.page}>
      <SafeAreaView edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText style={styles.eyebrow}>LOOKING BACK</ThemedText>
          <View style={styles.headingRow}><ThemedText type="title" style={styles.heading}>Your history.</ThemedText><Pressable accessibilityLabel={showHidden ? 'Hide hidden entries' : 'Show hidden entries'} onPress={() => setShowHidden(!showHidden)} style={styles.filterButton}><SymbolView name={showHidden ? 'eye' : 'eye.slash'} tintColor="#2D6460" size={18} /><ThemedText style={styles.filterText}>{showHidden ? 'Hide' : 'Hidden'}{hiddenCount > 0 ? ` ${hiddenCount}` : ''}</ThemedText></Pressable></View>
          <ThemedText themeColor="textSecondary" style={styles.intro}>A quiet record of the details you chose to notice.</ThemedText>
          {loading ? <ActivityIndicator color="#E96D4C" style={styles.loader} /> : visibleHistory.length === 0 ? <View style={styles.empty}><SymbolView name="calendar" tintColor="#2D6460" size={26} /><ThemedText style={styles.emptyTitle}>{hiddenCount > 0 ? 'Your entries are hidden' : 'No check-ins yet'}</ThemedText><ThemedText themeColor="textSecondary" style={styles.emptyBody}>{hiddenCount > 0 ? 'Use the eye control above to show them again.' : 'Your saved daily inputs will appear here.'}</ThemedText></View> : visibleHistory.map((entry) => <HistoryCard key={entry.date} entry={entry} hidden={Boolean(entry.hidden)} onToggle={() => toggleHidden(entry.date)} />)}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function HistoryCard({ entry, hidden, onToggle }: { entry: HealthEntry; hidden: boolean; onToggle: () => void }) {
  const date = new Date(`${entry.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const hasDerivedMetrics = entry.motionScore != null || entry.gadgetFreeSleep != null;
  return <View style={styles.card}><View style={styles.cardHeader}><ThemedText style={styles.date}>{date}</ThemedText><View style={styles.cardActions}><View style={styles.mood}><ThemedText style={styles.moodDot}>{entry.mood}</ThemedText><ThemedText themeColor="textSecondary">{moodLabels[entry.mood - 1]}</ThemedText></View><Pressable accessibilityLabel={hidden ? `Show ${date}` : `Hide ${date}`} onPress={onToggle} style={styles.eyeButton}><SymbolView name={hidden ? 'eye' : 'eye.slash'} tintColor="#2D6460" size={17} /></Pressable></View></View><View style={styles.metrics}><Metric label="Sleep" value={`${entry.sleep}h`} /><Metric label="Water" value={`${entry.water} glasses`} /><Metric label="Move" value={`${entry.movement} min`} /></View>{hasDerivedMetrics ? <View style={styles.metrics}><Metric label="Screen" value={`${entry.screenTime} min`} /><Metric label="Motion" value={entry.motionScore != null ? `${entry.motionScore}%` : '—'} /><Metric label="Gadget-free" value={entry.gadgetFreeSleep != null ? `${entry.gadgetFreeSleep} min` : '—'} /></View> : null}{entry.note ? <ThemedText themeColor="textSecondary" style={styles.note}>{entry.note}</ThemedText> : null}</View>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <View style={styles.metric}><ThemedText themeColor="textSecondary" style={styles.metricLabel}>{label}</ThemedText><ThemedText style={styles.metricValue}>{value}</ThemedText></View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' }, content: { padding: 22, paddingBottom: 110, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' }, eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginTop: 8 }, headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, heading: { color: '#292624', fontSize: 38, lineHeight: 42, marginTop: -4 }, intro: { fontSize: 16, lineHeight: 24, marginBottom: 5 }, filterButton: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 9, borderRadius: 18, backgroundColor: '#E7F0E9' }, filterText: { color: '#2D6460', fontSize: 12, fontWeight: '700' }, loader: { marginTop: 40 }, empty: { alignItems: 'center', gap: 8, padding: 42, backgroundColor: '#E7F0E9', borderRadius: 16, marginTop: 10 }, emptyTitle: { color: '#294B47', fontSize: 18, fontWeight: '700' }, emptyBody: { fontSize: 14 }, card: { backgroundColor: '#FFFDF9', borderRadius: 16, borderWidth: 1, borderColor: '#E8DED5', padding: 17, gap: 15 }, cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, cardActions: { flexDirection: 'row', alignItems: 'center', gap: 12 }, eyeButton: { padding: 5 }, date: { color: '#292624', fontSize: 17, fontWeight: '700' }, mood: { flexDirection: 'row', alignItems: 'center', gap: 7 }, moodDot: { width: 25, height: 25, borderRadius: 13, overflow: 'hidden', textAlign: 'center', paddingTop: 3, backgroundColor: '#E96D4C', color: '#FFF9F3', fontSize: 12, fontWeight: '700' }, metrics: { flexDirection: 'row', gap: 10 }, metric: { flex: 1, backgroundColor: '#F7F2EC', borderRadius: 10, padding: 10 }, metricLabel: { fontSize: 11 }, metricValue: { color: '#292624', fontSize: 14, fontWeight: '700', marginTop: 4 }, note: { borderTopWidth: 1, borderTopColor: '#E8DED5', paddingTop: 12, fontSize: 14, lineHeight: 20 },
});
