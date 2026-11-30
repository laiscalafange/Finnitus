UPDATE "Meta"
SET "Mconfigurada" = TRUE
WHERE NOT "Mconfigurada" AND "Mvalor_objetivo" > 0;

-- Aportes em rascunhos já gravados são preservados para o usuário configurar a meta.
UPDATE "Meta"
SET "Mstatus" = 'EM_ANDAMENTO', "Mdata_conclusao" = NULL
WHERE NOT "Mconfigurada" AND "Mvalor_objetivo" = 0
  AND "Mstatus" = 'CONCLUIDA' AND "Mvalor_atual" > 0;
