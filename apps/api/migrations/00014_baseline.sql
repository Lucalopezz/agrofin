-- +goose Up
-- Instalações novas começam com o esquema consolidado da versão 14.

-- Contas, funcionários e sessões
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    login_name TEXT NOT NULL UNIQUE CHECK (btrim(login_name) <> ''),
    password_hash TEXT NOT NULL CHECK (btrim(password_hash) <> ''),
    timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    name TEXT NOT NULL CONSTRAINT users_name_length_check CHECK (char_length(btrim(name)) BETWEEN 1 AND 100)
);

CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    active BOOLEAN NOT NULL DEFAULT true,
    deactivated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id),
    CHECK ((active AND deactivated_at IS NULL) OR (NOT active AND deactivated_at IS NOT NULL))
);

-- Nomes iguais são permitidos: o ID distingue pessoas e preserva o histórico.
CREATE INDEX employees_active_by_user_idx ON employees (user_id, active, name);

-- Cada login cria uma sessão opaca. O navegador recebe o token aleatório, mas
-- este banco guarda só SHA-256, para que um dump não seja suficiente para entrar.
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- A sessão pertence ao gerente; apagar o usuário deve remover suas sessões.
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- SHA-256 tem 32 bytes; UNIQUE impede colisão/reuso de token entre sessões.
    token_hash BYTEA NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Atualizado quando a sessão é validada; permite expiração por inatividade.
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Limite absoluto, independente de atividade contínua.
    expires_at TIMESTAMPTZ NOT NULL,
    -- Revogar sem depender de o navegador ter apagado corretamente o cookie.
    revoked_at TIMESTAMPTZ,
    CHECK (expires_at > created_at)
);

-- Ajuda a consultar sessões ativas de um usuário sem incluir linhas revogadas.
CREATE INDEX sessions_active_by_user_idx ON sessions (user_id, expires_at)
WHERE revoked_at IS NULL;

-- Tarifas, colheitas, diárias e pagamentos
-- O GiST combina igualdade de UUID/texto com interseção de períodos para evitar
-- duas tarifas simultâneas no mesmo escopo, inclusive sob gravações concorrentes.
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE harvest_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    employee_id UUID,
    box_type TEXT NOT NULL CHECK (box_type IN ('normal', 'moagem')),
    rate_ciphertext BYTEA NOT NULL CHECK (octet_length(rate_ciphertext) > 0),
    rate_nonce BYTEA NOT NULL CHECK (octet_length(rate_nonce) > 0),
    rate_key_version TEXT NOT NULL CHECK (btrim(rate_key_version) <> ''),
    valid_from DATE NOT NULL,
    valid_until DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, employee_id) REFERENCES employees (user_id, id),
    CHECK (valid_until IS NULL OR valid_until > valid_from)
);

-- A vigência usa limite final exclusivo. Tarifa geral e individual podem
-- coexistir; qual prevalece entre elas ainda é uma decisão de negócio.
ALTER TABLE harvest_rates ADD CONSTRAINT harvest_rates_general_no_overlap
    EXCLUDE USING gist (
        user_id WITH =,
        box_type WITH =,
        daterange(valid_from, valid_until, '[)') WITH &&
    ) WHERE (employee_id IS NULL);

ALTER TABLE harvest_rates ADD CONSTRAINT harvest_rates_employee_no_overlap
    EXCLUDE USING gist (
        user_id WITH =,
        employee_id WITH =,
        box_type WITH =,
        daterange(valid_from, valid_until, '[)') WITH &&
    ) WHERE (employee_id IS NOT NULL);

CREATE TABLE harvests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    employee_id UUID NOT NULL,
    harvest_date DATE NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id),
    FOREIGN KEY (user_id, employee_id) REFERENCES employees (user_id, id),
    FOREIGN KEY (created_by) REFERENCES users (id)
);

CREATE INDEX harvests_user_date_idx ON harvests (user_id, harvest_date, employee_id);

CREATE TABLE harvest_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    harvest_id UUID NOT NULL,
    box_type TEXT NOT NULL CHECK (box_type IN ('normal', 'moagem')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    -- A tarifa aplicada é uma fotografia cifrada, não uma referência à tarifa atual.
    applied_rate_ciphertext BYTEA NOT NULL CHECK (octet_length(applied_rate_ciphertext) > 0),
    applied_rate_nonce BYTEA NOT NULL CHECK (octet_length(applied_rate_nonce) > 0),
    applied_rate_key_version TEXT NOT NULL CHECK (btrim(applied_rate_key_version) <> ''),
    FOREIGN KEY (user_id, harvest_id) REFERENCES harvests (user_id, id),
    UNIQUE (harvest_id, box_type)
);

CREATE TABLE daily_work (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    employee_id UUID NOT NULL,
    work_date DATE NOT NULL,
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, employee_id) REFERENCES employees (user_id, id)
);

CREATE INDEX daily_work_user_date_idx ON daily_work (user_id, work_date, employee_id);

CREATE TABLE employee_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    employee_id UUID NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL,
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, employee_id) REFERENCES employees (user_id, id),
    CHECK (period_end > period_start)
);

CREATE INDEX employee_payments_period_idx ON employee_payments (user_id, employee_id, period_start, period_end);
CREATE INDEX employee_payments_user_paid_at_idx ON employee_payments (user_id, paid_at, id);

CREATE TABLE payroll_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    employee_id UUID NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('credit', 'debit')),
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    reason TEXT NOT NULL CHECK (btrim(reason) <> ''),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, employee_id) REFERENCES employees (user_id, id),
    CHECK (period_end > period_start)
);

CREATE INDEX payroll_adjustments_period_idx ON payroll_adjustments (user_id, employee_id, period_start, period_end);

-- Vendas, recebimentos e despesas
CREATE TABLE sales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    sold_at DATE NOT NULL,
    buyer_name TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id)
);

CREATE INDEX sales_user_date_idx ON sales (user_id, sold_at);

CREATE TABLE sale_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    sale_id UUID NOT NULL,
    sale_type TEXT NOT NULL CHECK (sale_type IN ('exportacao', 'mercado', 'moagem')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_ciphertext BYTEA NOT NULL CHECK (octet_length(unit_price_ciphertext) > 0),
    unit_price_nonce BYTEA NOT NULL CHECK (octet_length(unit_price_nonce) > 0),
    unit_price_key_version TEXT NOT NULL CHECK (btrim(unit_price_key_version) <> ''),
    FOREIGN KEY (user_id, sale_id) REFERENCES sales (user_id, id)
);

CREATE TABLE sale_discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    sale_id UUID NOT NULL,
    reason TEXT NOT NULL CHECK (btrim(reason) <> ''),
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    FOREIGN KEY (user_id, sale_id) REFERENCES sales (user_id, id)
);

CREATE TABLE sale_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    sale_id UUID NOT NULL,
    received_at TIMESTAMPTZ NOT NULL,
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    FOREIGN KEY (user_id, sale_id) REFERENCES sales (user_id, id)
);

CREATE INDEX sale_receipts_user_date_idx ON sale_receipts (user_id, received_at);

-- Despesas gerais são saídas já pagas. Compras de insumos têm pagamentos próprios,
-- evitando registrar a mesma saída também em expenses.
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    paid_at TIMESTAMPTZ NOT NULL,
    category TEXT NOT NULL CHECK (btrim(category) <> ''),
    description TEXT,
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX expenses_user_date_idx ON expenses (user_id, paid_at);

-- Insumos, estoque e pulverizações
CREATE TABLE input_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    name TEXT NOT NULL CHECK (btrim(name) <> ''),
    category TEXT NOT NULL CHECK (category IN ('fertilizante', 'defensivo')),
    default_unit TEXT NOT NULL CHECK (btrim(default_unit) <> ''),
    -- Pendente permite cadastrar o produto mesmo sem conhecer o saldo inicial.
    stock_control_state TEXT NOT NULL DEFAULT 'pending' CHECK (stock_control_state IN ('pending', 'tracked')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes TEXT,
    UNIQUE (user_id, id)
);

CREATE TABLE input_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    purchased_at DATE NOT NULL,
    supplier_name TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, id)
);

CREATE INDEX input_purchases_user_date_idx ON input_purchases (user_id, purchased_at);

CREATE TABLE purchase_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    purchase_id UUID NOT NULL,
    product_id UUID NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL CHECK (btrim(unit) <> ''),
    unit_cost_ciphertext BYTEA NOT NULL CHECK (octet_length(unit_cost_ciphertext) > 0),
    unit_cost_nonce BYTEA NOT NULL CHECK (octet_length(unit_cost_nonce) > 0),
    unit_cost_key_version TEXT NOT NULL CHECK (btrim(unit_cost_key_version) <> ''),
    FOREIGN KEY (user_id, purchase_id) REFERENCES input_purchases (user_id, id),
    FOREIGN KEY (user_id, product_id) REFERENCES input_products (user_id, id),
    UNIQUE (user_id, product_id, id)
);

CREATE TABLE input_purchase_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    purchase_id UUID NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL,
    amount_ciphertext BYTEA NOT NULL CHECK (octet_length(amount_ciphertext) > 0),
    amount_nonce BYTEA NOT NULL CHECK (octet_length(amount_nonce) > 0),
    amount_key_version TEXT NOT NULL CHECK (btrim(amount_key_version) <> ''),
    FOREIGN KEY (user_id, purchase_id) REFERENCES input_purchases (user_id, id)
);

CREATE INDEX input_purchase_payments_user_date_idx ON input_purchase_payments (user_id, paid_at);

CREATE TABLE spray_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    applied_at DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    moon_phase TEXT CHECK (moon_phase IN (
        'new_moon', 'waxing_crescent', 'first_quarter', 'waxing_gibbous',
        'full_moon', 'waning_gibbous', 'last_quarter', 'waning_crescent'
    )),
    UNIQUE (user_id, id)
);

CREATE INDEX spray_applications_user_date_idx ON spray_applications (user_id, applied_at);

CREATE TABLE spraying_inputs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    spray_application_id UUID NOT NULL,
    product_id UUID NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL CHECK (quantity > 0),
    unit TEXT NOT NULL CHECK (btrim(unit) <> ''),
    FOREIGN KEY (user_id, spray_application_id) REFERENCES spray_applications (user_id, id),
    FOREIGN KEY (user_id, product_id) REFERENCES input_products (user_id, id),
    UNIQUE (spray_application_id, product_id),
    UNIQUE (user_id, product_id, id)
);

CREATE TABLE stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    product_id UUID NOT NULL,
    movement_date DATE NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL CHECK (quantity <> 0),
    unit TEXT NOT NULL CHECK (btrim(unit) <> ''),
    source_type TEXT NOT NULL CHECK (source_type IN ('opening', 'purchase', 'spraying', 'adjustment')),
    purchase_item_id UUID UNIQUE,
    spraying_input_id UUID UNIQUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id, product_id) REFERENCES input_products (user_id, id),
    -- A FK também compara produto e gerente: um movimento não pode apontar para
    -- a compra ou pulverização de outro insumo.
    FOREIGN KEY (user_id, product_id, purchase_item_id) REFERENCES purchase_items (user_id, product_id, id),
    FOREIGN KEY (user_id, product_id, spraying_input_id) REFERENCES spraying_inputs (user_id, product_id, id),
    CHECK (
        (source_type = 'purchase' AND purchase_item_id IS NOT NULL AND spraying_input_id IS NULL AND quantity > 0)
        OR (source_type = 'spraying' AND spraying_input_id IS NOT NULL AND purchase_item_id IS NULL AND quantity < 0)
        OR (source_type IN ('opening', 'adjustment') AND purchase_item_id IS NULL AND spraying_input_id IS NULL)
    )
);

CREATE INDEX stock_movements_balance_idx ON stock_movements (user_id, product_id, movement_date);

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

-- Auditoria
CREATE TABLE audit_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    actor_id UUID NOT NULL,
    happened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    entity_type TEXT NOT NULL CHECK (btrim(entity_type) <> ''),
    entity_id UUID NOT NULL,
    operation TEXT NOT NULL CHECK (btrim(operation) <> ''),
    -- Antes/depois ficam em um único envelope cifrado para impedir vazamento
    -- de valores financeiros por uma cópia isolada do banco de auditoria.
    payload_ciphertext BYTEA NOT NULL CHECK (octet_length(payload_ciphertext) > 0),
    payload_nonce BYTEA NOT NULL CHECK (octet_length(payload_nonce) > 0),
    payload_key_version TEXT NOT NULL CHECK (btrim(payload_key_version) <> ''),
    FOREIGN KEY (actor_id) REFERENCES users (id)
);

CREATE INDEX audit_events_entity_idx ON audit_events (user_id, entity_type, entity_id, happened_at);

-- +goose Down
-- A reversão da instalação inicial remove o esquema e seus dados.
DROP TABLE audit_events;
DROP TABLE spraying_input_corrections;
DROP TABLE stock_movements;
DROP TABLE spraying_inputs;
DROP TABLE spray_applications;
DROP TABLE input_purchase_payments;
DROP TABLE purchase_items;
DROP TABLE input_purchases;
DROP TABLE input_products;
DROP TABLE expenses;
DROP TABLE sale_receipts;
DROP TABLE sale_discounts;
DROP TABLE sale_items;
DROP TABLE sales;
DROP TABLE payroll_adjustments;
DROP TABLE employee_payments;
DROP TABLE daily_work;
DROP TABLE harvest_items;
DROP TABLE harvests;
DROP TABLE harvest_rates;
DROP TABLE sessions;
DROP TABLE employees;
DROP TABLE users;
