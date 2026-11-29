-- OPCIONAL: padroniza os status antigos de ativos nos novos nomes.
-- O sistema já interpreta INATIVO como Baixa e EM_MANUTENCAO como Em Manutenção,
-- então este script só deixa o banco igual ao que a tela mostra.
-- Status atuais: ATIVO | MANUTENCAO (Em Manutenção) | BAIXA | INUTILIZADO
BEGIN;
UPDATE public."ATIVOS" SET status = 'BAIXA' WHERE status = 'INATIVO';
UPDATE public."ATIVOS" SET status = 'MANUTENCAO' WHERE status = 'EM_MANUTENCAO';
COMMIT;
