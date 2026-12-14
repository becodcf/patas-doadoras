// Fachada única de acesso a dados. O restante do app só conhece `api`.
// Modo normal: Supabase. Modo demo (vite --mode demo): Postgres no navegador com o mesmo SQL.
// O alias #modo (vite.config.js) deixa o PGlite fora do build de produção.
export const isDemo = import.meta.env.VITE_MODE === 'demo';
const impl = isDemo ? await import('#modo') : await import('./supabase.js');
export const api = impl.default;
