import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;
// Link de acesso vencido ou já usado: o Supabase volta com o erro no endereço.
const volta = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
const erroLink = volta.get('error_code') || volta.get('error');
const sb = url && key ? createClient(url, key) : null;
const semConfig = () => new Error('Supabase não configurado. Crie o arquivo web/.env.local (veja o README).');
const ERROS_LOGIN = {
  over_email_send_rate_limit: 'Muitos e-mails enviados agora. Espere alguns minutos e tente de novo.',
  email_address_not_authorized: 'O envio de e-mails ainda não foi configurado para este endereço (veja SMTP no README).',
};

export default {
  configurado: !!sb,
  erroLink: erroLink ? 'Este link de acesso venceu ou já foi usado. Peça um novo abaixo.' : null,
  // Toda regra de negócio é uma função SQL que recebe um jsonb (parâmetro "p").
  async rpc(nome, args = {}) {
    if (!sb) throw semConfig();
    const { data, error } = await sb.rpc(nome, { p: args });
    if (error) throw new Error(error.message);
    return data;
  },
  async usuario() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data.session?.user ?? null;
  },
  onAuth(cb) {
    if (!sb) return () => {};
    const { data } = sb.auth.onAuthStateChange((_e, s) => { setTimeout(() => cb(s?.user ?? null)); }); // fora do callback: ele não pode esperar outra chamada ao Supabase
    return () => data.subscription.unsubscribe();
  },
  async entrar(email) {
    if (!sb) throw semConfig();
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + '/entrar' } });
    if (error) throw new Error(ERROS_LOGIN[error.code] || error.message);
    return { enviado: true };
  },
  async sair() { await sb?.auth.signOut(); },
};
