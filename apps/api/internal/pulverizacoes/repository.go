// Grava o evento e as saídas de estoque na unidade cadastrada de cada insumo.
package pulverizacoes

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/lucalopezz/agrofin/apps/api/internal/insumos"
)

type application struct {
	appliedAt time.Time
	notes     string
	moonPhase *string
	inputs    []input
}

type input struct {
	productID string
	quantity  insumos.Quantity
}

type repository struct{ pool *pgxpool.Pool }

var errProductNotFound = errors.New("pulverizações: insumo não encontrado")

func (repo repository) create(ctx context.Context, userID string, app application) (string, error) {
	var id string
	// Se um produto faltar, a transação desfaz inclusive as saídas dos itens anteriores.
	err := pgx.BeginFunc(ctx, repo.pool, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `
            INSERT INTO spray_applications (user_id, applied_at, notes, moon_phase)
            VALUES ($1, $2, NULLIF($3, ''), $4)
            RETURNING id`, userID, app.appliedAt, app.notes, app.moonPhase).Scan(&id)
		if err != nil {
			return err
		}
		for _, item := range app.inputs {
			// A saída copia a linha de uso e inverte o sinal. A unidade e o dono vêm do cadastro.
			tag, err := tx.Exec(ctx, `
                WITH used AS (
                    INSERT INTO spraying_inputs (user_id, spray_application_id, product_id, quantity, unit)
                    SELECT user_id, $2, id, $4::text::numeric, default_unit
                    FROM input_products WHERE user_id = $1 AND id = $3
                    RETURNING id, user_id, product_id, quantity, unit
                )
                INSERT INTO stock_movements (user_id, product_id, movement_date, quantity,
                    unit, source_type, spraying_input_id)
                SELECT user_id, product_id, $5, -quantity, unit, 'spraying', id FROM used`,
				userID, id, item.productID, item.quantity.String(), app.appliedAt)
			if err != nil {
				return err
			}
			if tag.RowsAffected() == 0 {
				return errProductNotFound
			}
		}
		return nil
	})
	return id, err
}
