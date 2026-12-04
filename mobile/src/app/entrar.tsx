import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { BackHeader, Button, Card, Field, s } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

export default function SignIn() {
  const { t } = useI18n();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setMsg(null);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) setMsg(t.auth.error); else router.back();
    } else {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() } } });
      setBusy(false);
      if (error) setMsg(error.message); else if (!data.session) setMsg(t.auth.check); else router.back();
    }
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BackHeader />
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={s.h1}>{mode === 'login' ? t.auth.title : t.auth.signup}</Text>
          {mode === 'signup' ? <Field label={t.auth.name} value={name} onChangeText={setName} autoComplete="name" /> : null}
          <Field label={t.auth.email} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Field label={t.auth.password} value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {msg ? <Text accessibilityRole="alert" style={{ color: msg === t.auth.check ? C.green : '#B3261E' }}>{msg}</Text> : null}
          <Button title={mode === 'login' ? t.auth.login : t.auth.signup} onPress={submit} disabled={busy || !email || password.length < 6} />
          <Text onPress={() => setMode(mode === 'login' ? 'signup' : 'login')} style={{ color: C.blue, textAlign: 'center', padding: 8 }}>{mode === 'login' ? t.auth.toSignup : t.auth.toLogin}</Text>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
