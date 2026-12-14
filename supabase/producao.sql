-- Rode no SQL Editor do Supabase DEPOIS das migrações 0001 e 0002 e ANTES do seu primeiro login no site.
-- 1) Quem é administrador. Troque pelo seu e-mail, em letras minúsculas (pode ter vários: '["a@x.com","b@x.com"]').
--    O papel é definido no primeiro login: um e-mail que já se cadastrou como tutor não vira administrador.
update config set valor = '["seu-email@exemplo.com"]'::jsonb where chave = 'admin_emails';

-- 2) Rotinas UC09/UC10 (prazos, fim de descanso, aposentadoria) a cada minuto.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('patas-rotinas', '* * * * *', $$select rodar_rotinas()$$);

-- 3) Conferência: deve mostrar o seu e-mail e 1 rotina.
select (select valor from config where chave = 'admin_emails') as administradores,
       (select count(*) from cron.job where jobname = 'patas-rotinas') as rotinas;

-- O e-mail das notificações é configurado pelo painel: veja "E-mails de aviso" no README.
