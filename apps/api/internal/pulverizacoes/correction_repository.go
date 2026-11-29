// Corrige a quantidade usada e preserva as versões anteriores e a baixa original.
package pulverizacoes

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/lucalopezz/agrofin/apps/api/internal/insumos"
)

type inputCorrection struct {
	applicationID string
	productID     string
	quantity      insumos.Quantity
}

var errInputNotFound = errors.New("pulverizações: item não encontrado")

func (repo repository) correctInput(ctx context.Context, userID string, correction inputCorrection) error {
	return pgx.BeginFunc(ctx, repo.pool, func(tx pgx.Tx) error {
		var itemID, unit, previous string
		var appliedAt time.Time
		err := tx.QueryRow(ctx, `
			SELECT i.id, i.quantity::text, i.unit, a.applied_at
			FROM spraying_inputs i
			JOIN spray_applications a ON a.user_id = i.user_id AND a.id = i.spray_application_id
			WHERE i.user_id = $1 AND i.spray_application_id = $2 AND i.product_id = $3
			FOR UPDATE OF i
		`, userID, correction.applicationID, correction.productID).Scan(&itemID, &previous, &unit, &appliedAt)
		if errors.Is(err, pgx.ErrNoRows) {
			return errInputNotFound
		}
		if err != nil {
			return err
		}
		next := correction.quantity.String()
		if previous == next {
			return nil
		}
		// A baixa original fica no livro. A diferença recompõe o saldo na data em que houve consumo.
		_, err = tx.Exec(ctx, `
			WITH movement AS (
				INSERT INTO stock_movements (user_id, product_id, movement_date, quantity, unit, source_type, notes)
				VALUES ($1, $2, $4, $5::text::numeric - $6::text::numeric, $7,
					'adjustment', 'Correção de quantidade da pulverização')
				RETURNING id
			), corrected AS (
				UPDATE spraying_inputs SET quantity = $6::text::numeric
				WHERE user_id = $1 AND product_id = $2 AND id = $3
			)
			INSERT INTO spraying_input_corrections (user_id, product_id, spraying_input_id,
				stock_movement_id, previous_quantity, corrected_quantity)
			SELECT $1, $2, $3, movement.id, $5::text::numeric, $6::text::numeric FROM movement
		`, userID, correction.productID, itemID, appliedAt, previous, next, unit)
		return err
	})
}
