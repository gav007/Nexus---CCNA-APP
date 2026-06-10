// authStore.js
// Thin wrapper around Supabase Auth (email + password). Safe to import even
// when Supabase isn't configured — every call no-ops gracefully.

import { isSupabaseConfigured, supabase } from './supabaseClient';

export { isSupabaseConfigured };

export async function getCurrentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}

export function onAuthChange(callback) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => data?.subscription?.unsubscribe();
}

// Fires when the user arrives via a password-reset email link. The Supabase
// client establishes a temporary recovery session and emits this event; the
// app then shows the "set a new password" screen.
export function onPasswordRecovery(callback) {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') callback();
  });
  return () => data?.subscription?.unsubscribe();
}

// Where Supabase sends users back to after they click an email link. Uses the
// current origin so it works on localhost and production alike — the matching
// URL must be added to the Supabase "Redirect URLs" allow list.
function authRedirectUrl(kind) {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}/?auth=${kind}`;
}

export async function signUp(email, password) {
  if (!supabase) throw new Error('Accounts are not configured.');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: authRedirectUrl('confirmed') },
  });
  if (error) throw new Error(error.message);
  return data.user;
}

export async function resetPassword(email) {
  if (!supabase) throw new Error('Accounts are not configured.');
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: authRedirectUrl('recovery'),
  });
  if (error) throw new Error(error.message);
}

export async function updatePassword(newPassword) {
  if (!supabase) throw new Error('Accounts are not configured.');
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function signIn(email, password) {
  if (!supabase) throw new Error('Accounts are not configured.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return data.user;
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}
