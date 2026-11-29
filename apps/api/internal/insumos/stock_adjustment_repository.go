// Registra a diferença entre a contagem física e o saldo na data informada.
package insumos

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

type stockAdjustmentInput struct {
	productID string
	countedAt time.Time
	quantity  Quantity
	reason    string
}

var (
	errStockPending    = errors.New("insumos: estoque pendente")
	errStockUnchanged  = errors.New("insumos: contagem igual ao saldo registrado")
	errAdjustmentRange = errors.New("insumos: ajuste fora do intervalo")
)

func (r *Repository) adjustStock(ctx context.Context, userID string, input stockAdjustmentInput) (string, error) {
	var delta string
	err := pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		var unit, state string
		// A contagem precisa enxergar os movimentos confirmados antes de determinar a diferença.
		err := tx.QueryRow(ctx, `
			SELECT default_unit, stock_control_state FROM input_products
			WHERE user_id = $1 AND id = $2 FOR UPDATE
		`, userID, input.productID).Scan(&unit, &state)
		if errors.Is(err, pgx.ErrNoRows) {
			return errProductNotFound
		}
		if err != nil {
			return err
		}
		if state == stockPending {
			return errStockPending
		}

		var unchanged, outOfRange bool
		err = tx.QueryRow(ctx, `
			WITH difference AS (
				SELECT $4::text::numeric - COALESCE(SUM(quantity), 0) AS delta
				FROM stock_movements
				WHERE user_id = $1 AND product_id = $2 AND movement_date <= $3
			), movement AS (
				INSERT INTO stock_movements (user_id, product_id, movement_date, quantity, unit, source_type, notes)
				SELECT $1, $2, $3, delta, $5, 'adjustment', $6
				FROM difference
				WHERE delta <> 0 AND abs(delta) < 1000000000000
				RETURNING quantity
			)
			SELECT COALESCE((SELECT quantity::text FROM movement), ''),
				delta = 0, abs(delta) >= 1000000000000
			FROM difference
		`, userID, input.productID, input.countedAt, input.quantity.String(), unit, input.reason).
			Scan(&delta, &unchanged, &outOfRange)
		switch {
		case err != nil:
			return err
		case unchanged:
			return errStockUnchanged
		case outOfRange:
			return errAdjustmentRange
		default:
			return nil
		}
	})
	return delta, err
}
