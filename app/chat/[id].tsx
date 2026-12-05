import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS } from '@/lib/theme';
import type { Message } from '@/lib/types';

export default function Chat() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useRouter().useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList<Message>>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', id)
        .order('created_at', { ascending: true });
      setMessages((data as Message[]) ?? []);
      setLoading(false);
    })();

    const channel = supabase
      .channel(`chat_${id}`)
      .on(
        'postgres',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id]);

  const send = async () => {
    if (!text.trim() || !profile) return;
    const content = text.trim();
    setText('');
    await supabase.from('messages').insert({ conversation_id: id, sender_id: profile.id, content });
  };

  const report = () => {
    Alert.alert('Signaler un abus', 'Voulez-vous signaler cette conversation à la modération ACHATIA ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Signaler',
        style: 'destructive',
        onPress: () =>
          supabase.from('reports').insert({ reporter_id: profile!.id, conversation_id: id, reason: 'abus_message' }),
      },
    ]);
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={C.gold} />
        </Pressable>
        <Text style={styles.title}>Discussion</Text>
        <Pressable onPress={report} style={styles.backBtn}>
          <Ionicons name="warning-outline" size={22} color={C.error} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.gold} size="large" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.sender_id === profile?.id;
            return (
              <View style={[styles.bubbleRow, mine && { justifyContent: 'flex-end' }]}>
                <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                  <Text style={[styles.bubbleTxt, mine && { color: C.white }]}>{item.content}</Text>
                </View>
              </View>
            );
          }}
        />
      )}

      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 12 }]}>
        <TextInput
          placeholder="Écrivez votre message…"
          placeholderTextColor={C.gray400}
          value={text}
          onChangeText={setText}
          style={styles.input}
          multiline
        />
        <Pressable onPress={send} style={styles.sendBtn}>
          <Ionicons name="paper-plane" size={20} color={C.black} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.black, paddingBottom: 10, paddingHorizontal: 8 },
  backBtn: { padding: 8 },
  title: { flex: 1, textAlign: 'center', color: C.gold, fontFamily: FONT.display, fontSize: 18 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bubbleRow: { flexDirection: 'row', marginBottom: 10 },
  bubble: { maxWidth: '80%', borderRadius: RADIUS.lg, paddingHorizontal: 15, paddingVertical: 10 },
  mine: { backgroundColor: C.orange, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: C.white, borderBottomLeftRadius: 4 },
  bubbleTxt: { fontFamily: FONT.regular, fontSize: 14, color: C.black, lineHeight: 20 },
  inputBar: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.gray100, position: 'absolute', bottom: 0, left: 0, right: 0 },
  input: { flex: 1, backgroundColor: C.gray50, borderRadius: RADIUS.lg, paddingHorizontal: 16, paddingVertical: 10, fontFamily: FONT.regular, fontSize: 14, color: C.black, maxHeight: 100 },
  sendBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end' },
});
