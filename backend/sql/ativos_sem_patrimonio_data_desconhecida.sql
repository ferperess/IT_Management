-- "Não contém" (sem patrimônio) e "Desconhecido" (data de aquisição) nos ativos.
-- Ativos antigos ficam com as duas marcas em false: patrimônio/data vazios continuam
-- significando "ainda não informado", diferente de "Não contém"/"Desconhecido".
BEGIN;

ALTER TABLE public."ATIVOS"
  ADD COLUMN IF NOT EXISTS sem_patrimonio boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS data_desconhecida boolean NOT NULL DEFAULT false;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public."ATIVOS"'::regclass AND conname = 'ATIVOS_sem_patrimonio_check') THEN
    ALTER TABLE public."ATIVOS" ADD CONSTRAINT "ATIVOS_sem_patrimonio_check"
      CHECK (NOT sem_patrimonio OR patrimonio IS NULL);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public."ATIVOS"'::regclass AND conname = 'ATIVOS_data_desconhecida_check') THEN
    ALTER TABLE public."ATIVOS" ADD CONSTRAINT "ATIVOS_data_desconhecida_check"
      CHECK (NOT data_desconhecida OR data_aquisicao IS NULL);
  END IF;
END $$;

COMMIT;
