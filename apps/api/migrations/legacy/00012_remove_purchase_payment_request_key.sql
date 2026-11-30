-- +goose Up
ALTER TABLE input_purchase_payments DROP COLUMN request_key;

-- +goose Down
-- O esquema anterior exige um identificador nas linhas criadas desde a remoção.
ALTER TABLE input_purchase_payments
    ADD COLUMN request_key UUID NOT NULL DEFAULT gen_random_uuid(),
    ADD UNIQUE (user_id, request_key);
ALTER TABLE input_purchase_payments ALTER COLUMN request_key DROP DEFAULT;
