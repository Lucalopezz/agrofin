-- +goose Up
-- Bancos criados pelas primeiras migrações ainda podem exigir chaves que
-- a API deixou de enviar. Remover essas colunas preserva os lançamentos.
ALTER TABLE sale_receipts DROP COLUMN IF EXISTS request_key;
ALTER TABLE employee_payments DROP COLUMN IF EXISTS request_key;
ALTER TABLE expenses DROP COLUMN IF EXISTS request_key;

-- A primeira versão de número 10 tratava de despesas. Quem já a aplicou
-- pode ter chegado à versão 14 sem este índice de pagamentos.
CREATE INDEX IF NOT EXISTS employee_payments_user_paid_at_idx
    ON employee_payments (user_id, paid_at, id);

-- +goose Down
-- A versão 14 atual também grava sem chaves e consulta pelo índice de pagamento.
SELECT 1;
