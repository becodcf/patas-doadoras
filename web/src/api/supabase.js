import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;
const sb = url && key ? createClient(url, key) : null;
const semConfig = () => new Error('Supabase não configurado. Crie o arquivo web/.env.local (veja o README).');
const ERROS_LOGIN = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  user_already_exists: 'Já existe uma conta com este e-mail. Entre com a sua senha.',
  email_exists: 'Já existe uma conta com este e-mail. Entre com a sua senha.',
  weak_password: 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.',
  same_password: 'A senha nova precisa ser diferente da atual.',
  over_request_rate_limit: 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  over_email_send_rate_limit: 'O cadastro está indisponível agora. Tente de novo mais tarde.',
  email_address_not_authorized: 'O cadastro está indisponível agora. Tente de novo mais tarde.',
  email_not_confirmed: 'Esta conta ainda não foi liberada.',
  email_address_invalid: 'Este e-mail não parece válido. Confira o endereço.',
  reauthentication_needed: 'Saia, entre de novo e troque a senha em seguida.',
  signup_disabled: 'Novos cadastros estão fechados no momento.',
};
const traduzir = error => new Error(ERROS_LOGIN[error.code] || error.message);

export default {
  configurado: !!sb,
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
  // Sem envio de e-mails: exige "Confirm email" desligado no Supabase (veja o README).
  async criarConta(email, password) {
    if (!sb) throw semConfig();
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) throw traduzir(error);
    if (!data.session) throw new Error('Não foi possível abrir a conta. Se você já tem cadastro, entre com a sua senha.');
  },
  async entrar(email, password) {
    if (!sb) throw semConfig();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw traduzir(error);
  },
  async trocarSenha(password) {
    if (!sb) throw semConfig();
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw traduzir(error);
  },
  async sair() { await sb?.auth.signOut(); },
};
