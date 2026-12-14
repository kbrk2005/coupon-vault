import 'react-native-url-polyfill/auto';
import React, { useEffect, useState, useCallback } from 'react';
import { SafeAreaView, View, Text, TextInput, Button, FlatList, StyleSheet, Alert, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } });

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }) });

async function remindBeforeExpiry(item) {
  if (!item.expires_on) return;
  const when = new Date(item.expires_on + 'T09:00:00'); when.setDate(when.getDate() - 1);
  if (when <= new Date()) return;
  await Notifications.requestPermissionsAsync();
  await Notifications.scheduleNotificationAsync({
    content: { title: `${item.platform}: expires tomorrow`, body: item.title },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when } });
}

function Row({ title, data }) {
  return (<View style={s.row}><Text style={s.h}>{title}</Text>
    {data.length === 0 ? <Text style={s.mute}>Nothing yet</Text> :
    <FlatList horizontal data={data} keyExtractor={i => i.id} renderItem={({ item }) => (
      <View style={s.card}><Text style={s.b}>{item.platform}</Text><Text>{item.title}</Text>
        {item.code ? <Text selectable style={s.code}>{item.code}</Text> : null}
        {item.expires_on ? <Text style={s.mute}>Expires {item.expires_on}</Text> : null}</View>)} />}
  </View>);
}

function Auth() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const go = async (up) => {
    const { error } = up ? await supabase.auth.signUp({ email, password: pw }) : await supabase.auth.signInWithPassword({ email, password: pw });
    if (error) Alert.alert('Error', error.message); else if (up) Alert.alert('Check your email to verify your account');
  };
  return (<View style={s.pad}><Text style={s.h}>CouponVault</Text>
    <TextInput style={s.in} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
    <TextInput style={s.in} placeholder="Password (8+ chars)" secureTextEntry value={pw} onChangeText={setPw} />
    <Button title="Sign in" onPress={() => go(false)} /><View style={{ height: 8 }} /><Button title="Create account" onPress={() => go(true)} /></View>);
}

function Wallet() {
  const [items, setItems] = useState([]);
  const [f, setF] = useState({ kind: 'coupon', platform: '', title: '', code: '', expires_on: '' });
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('items').select('*').order('expires_on', { ascending: true });
    if (!error) setItems(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    if (!f.platform.trim() || !f.title.trim()) return Alert.alert('Platform and title are required');
    if (f.expires_on && !/^\d{4}-\d{2}-\d{2}$/.test(f.expires_on)) return Alert.alert('Use date format YYYY-MM-DD');
    const row = { kind: f.kind, platform: f.platform.trim(), title: f.title.trim(), code: f.code.trim() || null, expires_on: f.expires_on || null };
    const { data, error } = await supabase.from('items').insert(row).select().single();
    if (error) return Alert.alert('Error', error.message);
    remindBeforeExpiry(data); setF({ ...f, platform: '', title: '', code: '', expires_on: '' }); load();
  };
  return (<ScrollView contentContainerStyle={s.pad}>
    <Row title="Coupons" data={items.filter(i => i.kind === 'coupon')} />
    <Row title="Gift Cards" data={items.filter(i => i.kind === 'gift_card')} />
    <Text style={s.h}>Add new</Text>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Button title="Coupon" color={f.kind === 'coupon' ? '#e8590c' : '#888'} onPress={() => setF({ ...f, kind: 'coupon' })} />
      <Button title="Gift card" color={f.kind === 'gift_card' ? '#e8590c' : '#888'} onPress={() => setF({ ...f, kind: 'gift_card' })} /></View>
    {['platform', 'title', 'code', 'expires_on'].map(k => (
      <TextInput key={k} style={s.in} placeholder={k === 'expires_on' ? 'Expiry YYYY-MM-DD (optional)' : k === 'platform' ? 'Works on (e.g. Swiggy)' : k} value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} />))}
    <Button title="Save" onPress={add} /><View style={{ height: 16 }} />
    <Button title="Sign out" color="#888" onPress={() => supabase.auth.signOut()} /></ScrollView>);
}

export default function App() {
  const [session, setSession] = useState(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => setSession(sess));
    return () => sub.subscription.unsubscribe();
  }, []);
  return <SafeAreaView style={{ flex: 1 }}>{session ? <Wallet /> : <Auth />}</SafeAreaView>;
}

const s = StyleSheet.create({ pad: { padding: 20, gap: 10 }, row: { marginBottom: 16 }, h: { fontSize: 20, fontWeight: '700', marginVertical: 8 },
  in: { borderWidth: 1, borderColor: '#bbb', borderRadius: 8, padding: 10, marginVertical: 4 },
  card: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 12, marginRight: 10, minWidth: 160 },
  b: { fontWeight: '700' }, code: { fontFamily: 'monospace', marginTop: 4 }, mute: { color: '#888' } });
