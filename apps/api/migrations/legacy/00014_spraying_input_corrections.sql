-- +goose Up
CREATE TABLE spraying_input_corrections (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id UUID NOT NULL,
    product_id UUID NOT NULL,
    spraying_input_id UUID NOT NULL,
    stock_movement_id UUID NOT NULL REFERENCES stock_movements (id),
    previous_quantity NUMERIC(18, 6) NOT NULL CHECK (previous_quantity > 0),
    corrected_quantity NUMERIC(18, 6) NOT NULL CHECK (corrected_quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (user_id, product_id, spraying_input_id) REFERENCES spraying_inputs (user_id, product_id, id),
    CHECK (previous_quantity <> corrected_quantity)
);

CREATE INDEX spraying_input_corrections_input_idx ON spraying_input_corrections (spraying_input_id, id);

-- +goose Down
DROP TABLE spraying_input_corrections;
