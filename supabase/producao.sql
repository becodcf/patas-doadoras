-- Rode no SQL Editor do Supabase DEPOIS das migrações 0001, 0002 e 0003.
-- 1) Administrador: crie a sua conta no site (não preencha o cadastro de tutor), troque o e-mail abaixo e rode.
--    Se a resposta for "0 rows", a conta ainda não existe ou já tem outro papel.
insert into perfis(id, papel, nome, email)
select id, 'admin', 'Equipe Patas Doadoras', lower(email) from auth.users where lower(email) = 'seu-email@exemplo.com'
on conflict (id) do nothing returning papel, email;

-- 2) Rotinas UC09/UC10 (prazos, fim de descanso, aposentadoria) a cada minuto.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('patas-rotinas', '* * * * *', $$select rodar_rotinas()$$);

-- 3) Conferência: deve mostrar pelo menos 1 administrador e 1 rotina.
select (select count(*) from perfis where papel = 'admin') as administradores,
       (select count(*) from cron.job where jobname = 'patas-rotinas') as rotinas;
