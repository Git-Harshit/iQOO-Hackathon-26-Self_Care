import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

const boosters = [
  {
    tag: 'Movement',
    title: 'Walk like it is a secret mission',
    text: 'A ten-minute walk after meals can help your digestion, mood, and focus without feeling like a big chore.',
  },
  {
    tag: 'Joy',
    title: 'Collect tiny delights',
    text: 'A funny meme, a warm shower, a playlist, or a silly doodle counts as recovery. Joy is not a luxury — it is fuel.',
  },
  {
    tag: 'Sleep',
    title: 'Turn the room into a reset ritual',
    text: 'Dim lights, put the phone away, and let your body know the day is ending. Recovery starts before you close your eyes.',
  },
  {
    tag: 'Energy',
    title: 'Do the easiest version of the task',
    text: 'Make your goal smaller than your excuses. The 5-minute version still moves the story forward.',
  },
  {
    tag: 'Connection',
    title: 'Find a little social spark',
    text: 'A voice note, a quick check-in, or a funny message can lift the mood faster than doom-scrolling ever will.',
  },
  {
    tag: 'Mindset',
    title: 'Give yourself a “good enough” badge',
    text: 'Your health plan is imperfect by design. A decent day still counts as a healthy day.',
  },
];

const rituals = [
  'Drink water before your first task',
  'Stretch for 2 minutes before opening notifications',
  'Step outside for 5 minutes when your brain feels tight',
  'Choose one thing that adds delight, not just productivity',
  'Take a screen break before bed even if it is only ten minutes',
];

export default function BoosterScreen() {
  return (
    <ThemedView style={styles.page}>
      <SafeAreaView edges={['top']}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.eyebrow}>HEALTH BOOSTER</ThemedText>
          <ThemedText type="title" style={styles.heading}>Tiny habits that make life feel lighter.</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.intro}>
            A creative mix of physical care, emotional lift, and small joyful rituals for days that need a little more softness.
          </ThemedText>

          <View style={styles.heroCard}>
            <ThemedText style={styles.heroTitle}>This week&apos;s energy recipe</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.heroText}>
              1 good walk + 1 silly laugh + 1 sleep-friendly reset = a surprisingly strong day.
            </ThemedText>
          </View>

          <View style={styles.grid}>
            {boosters.map((item) => (
              <View key={item.title} style={styles.card}>
                <ThemedText style={styles.tag}>{item.tag}</ThemedText>
                <ThemedText style={styles.cardTitle}>{item.title}</ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.cardText}>{item.text}</ThemedText>
              </View>
            ))}
          </View>

          <View style={styles.routineCard}>
            <ThemedText style={styles.routineTitle}>A low-pressure ritual stack</ThemedText>
            {rituals.map((item) => (
              <View key={item} style={styles.routineItem}>
                <ThemedText style={styles.routineBullet}>•</ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.routineText}>{item}</ThemedText>
              </View>
            ))}
          </View>

          <View style={styles.memeCard}>
            <ThemedText style={styles.memeBadge}>Mood Pick</ThemedText>
            <ThemedText style={styles.memeText}>
              “I am not lazy. I am just recovering like a Victorian ghost with Wi‑Fi.”
            </ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F2EC' },
  content: { padding: 20, paddingBottom: 110, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center' },
  eyebrow: { color: '#E96D4C', fontSize: 12, letterSpacing: 1.5, fontWeight: '700', marginTop: 8 },
  heading: { color: '#292624', fontSize: 34, lineHeight: 39, marginTop: 6 },
  intro: { fontSize: 15, lineHeight: 22, marginTop: 8 },
  heroCard: { backgroundColor: '#2D6460', borderRadius: 18, padding: 18, gap: 8 },
  heroTitle: { color: '#FFF9F3', fontSize: 20, fontWeight: '700' },
  heroText: { color: '#D5E6DF', fontSize: 14, lineHeight: 22 },
  grid: { gap: 12 },
  card: { backgroundColor: '#FFFDF9', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8DED5', gap: 8 },
  tag: { backgroundColor: '#E7F0E9', color: '#2D6460', alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, fontSize: 11, fontWeight: '700', overflow: 'hidden' },
  cardTitle: { color: '#292624', fontSize: 18, fontWeight: '700' },
  cardText: { fontSize: 14, lineHeight: 21 },
  routineCard: { backgroundColor: '#FFFDF9', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E8DED5', gap: 10 },
  routineTitle: { color: '#292624', fontSize: 20, fontWeight: '700' },
  routineItem: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  routineBullet: { color: '#E96D4C', fontSize: 20, fontWeight: '700', lineHeight: 22 },
  routineText: { flex: 1, fontSize: 14, lineHeight: 20 },
  memeCard: { backgroundColor: '#F2E9E1', borderRadius: 18, padding: 16, gap: 8 },
  memeBadge: { color: '#2D6460', fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  memeText: { color: '#292624', fontSize: 16, fontWeight: '700', lineHeight: 24 },
});
