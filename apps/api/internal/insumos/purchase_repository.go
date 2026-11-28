// Grava a compra, a entrada de estoque e o pagamento na mesma operação PostgreSQL.
package insumos

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type purchaseDB interface {
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
	Query(context.Context, string, ...any) (pgx.Rows, error)
	QueryRow(context.Context, string, ...any) pgx.Row
}

type PurchaseRepository struct {
	db purchaseDB
}

func NewPurchaseRepository(db purchaseDB) *PurchaseRepository {
	return &PurchaseRepository{db: db}
}

func (r *PurchaseRepository) productUnit(ctx context.Context, userID, productID string) (string, error) {
	var unit string
	err := r.db.QueryRow(ctx, `
		SELECT default_unit FROM input_products WHERE user_id = $1 AND id = $2
	`, userID, productID).Scan(&unit)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", errProductNotFound
	}
	if err != nil {
		return "", fmt.Errorf("consultar unidade do insumo: %w", err)
	}
	return unit, nil
}

func (r *PurchaseRepository) create(ctx context.Context, p protectedPurchase) error {
	// Cada INSERT usa o registro retornado pelo anterior. O PostgreSQL trata o
	// comando inteiro como uma transação, inclusive quando a última inserção falha.
	// O pagamento à vista herda o dia da compra no fuso usado pelo relatório.
	_, err := r.db.Exec(ctx, `
		WITH purchase AS (
			INSERT INTO input_purchases (id, user_id, purchased_at, supplier_name, notes)
			VALUES ($1, $2, $3, NULLIF($4, ''), NULLIF($5, ''))
			RETURNING id, user_id, purchased_at
		), item AS (
			INSERT INTO purchase_items (id, user_id, purchase_id, product_id, quantity, unit,
				unit_cost_ciphertext, unit_cost_nonce, unit_cost_key_version)
			SELECT $6, user_id, id, $7, $8::text::numeric, $9, $10, $11, $12 FROM purchase
			RETURNING id, user_id, product_id, quantity, unit, purchase_id
		), movement AS (
			INSERT INTO stock_movements (user_id, product_id, movement_date, quantity, unit,
				source_type, purchase_item_id)
			SELECT item.user_id, item.product_id, purchase.purchased_at, item.quantity,
				item.unit, 'purchase', item.id
			FROM item JOIN purchase ON purchase.id = item.purchase_id
			RETURNING purchase_item_id
		)
		INSERT INTO input_purchase_payments (id, user_id, purchase_id, paid_at,
			amount_ciphertext, amount_nonce, amount_key_version)
		SELECT $13, purchase.user_id, purchase.id,
			purchase.purchased_at::timestamp AT TIME ZONE 'America/Sao_Paulo', $14, $15, $16
		FROM movement CROSS JOIN purchase
	`, p.ID, p.UserID, p.PurchasedAt, p.SupplierName, p.Notes,
		p.ItemID, p.ProductID, p.Quantity.String(), p.Unit,
		p.UnitCost.Ciphertext, p.UnitCost.Nonce, p.UnitCost.KeyVersion,
		p.PaymentID, p.Payment.Ciphertext, p.Payment.Nonce, p.Payment.KeyVersion,
	)
	if err != nil {
		return fmt.Errorf("gravar compra à vista: %w", err)
	}
	return nil
}

type protectedPurchasePayment struct {
	ID         string
	PurchaseID string
	PaidDay    time.Time
	Amount     protectedAmount
}

func (r *PurchaseRepository) listPaid(ctx context.Context, userID string, start, end time.Time) ([]protectedPurchasePayment, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id::text, purchase_id::text, (paid_at AT TIME ZONE 'America/Sao_Paulo')::date,
			amount_ciphertext, amount_nonce, amount_key_version
		FROM input_purchase_payments
		WHERE user_id = $1 AND paid_at >= $2 AND paid_at < $3
	`, userID, start, end)
	if err != nil {
		return nil, fmt.Errorf("consultar pagamentos de compras: %w", err)
	}
	defer rows.Close()

	var payments []protectedPurchasePayment
	for rows.Next() {
		var p protectedPurchasePayment
		if err := rows.Scan(
			&p.ID, &p.PurchaseID, &p.PaidDay, &p.Amount.Ciphertext, &p.Amount.Nonce, &p.Amount.KeyVersion,
		); err != nil {
			return nil, fmt.Errorf("ler pagamento de compra: %w", err)
		}
		payments = append(payments, p)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("listar pagamentos de compras: %w", err)
	}
	return payments, nil
}
