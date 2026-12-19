-- +goose Up
-- Registra caixas descontadas pelo barracão (ex.: quebra ou refugo) sem alterar
-- os itens efetivamente vendidos nem o cálculo financeiro em centavos.
ALTER TABLE sales
    ADD COLUMN IF NOT EXISTS discounted_boxes INTEGER NOT NULL DEFAULT 0 CHECK (discounted_boxes >= 0),
    ADD COLUMN IF NOT EXISTS discounted_boxes_reason TEXT;

-- +goose Down
ALTER TABLE sales
    DROP COLUMN IF EXISTS discounted_boxes_reason,
    DROP COLUMN IF EXISTS discounted_boxes;
