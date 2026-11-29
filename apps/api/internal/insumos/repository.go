// Persiste e consulta insumos no PostgreSQL sob a conta proprietária.
package insumos

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	pool *pgxpool.Pool
}

func NewRepository(pool *pgxpool.Pool) *Repository {
	return &Repository{pool: pool}
}

func (r *Repository) Create(ctx context.Context, product Product) (Product, error) {
	const query = `
		INSERT INTO input_products (user_id, name, category, default_unit, notes, stock_control_state)
		VALUES ($1, $2, $3, $4, NULLIF($5, ''), $6)
		RETURNING id::text
	`
	// O banco gera o ID e o devolve na própria inserção, sem consulta adicional.
	err := r.pool.QueryRow(ctx, query,
		product.UserID, product.Name, product.Category, product.DefaultUnit,
		product.Notes, product.StockControlState,
	).Scan(&product.ID)
	if err != nil {
		return Product{}, fmt.Errorf("criar insumo: %w", err)
	}
	return product, nil
}

// List soma os movimentos dos insumos da conta. O saldo fica nulo enquanto
// o estoque está pendente, pois a quantidade de abertura é desconhecida.
func (r *Repository) List(ctx context.Context, userID string) ([]Product, error) {
	// O ID desempata nomes iguais. COALESCE também cobre cadastros anteriores à coluna notes.
	const query = `SELECT p.id::text, p.name, p.category, COALESCE(p.notes, ''),
       p.stock_control_state, p.default_unit,
       CASE WHEN p.stock_control_state = 'tracked'
            THEN COALESCE(stock.balance, 0.000000)::text
       END AS stock_balance
FROM input_products p
LEFT JOIN LATERAL (
    SELECT SUM(m.quantity) AS balance
    FROM stock_movements m
    WHERE m.user_id = p.user_id AND m.product_id = p.id
) stock ON true
WHERE p.user_id = $1
ORDER BY p.name, p.id
`
	rows, err := r.pool.Query(ctx, query, userID)
	if err != nil {
		return nil, fmt.Errorf("consultar insumos: %w", err)
	}
	defer rows.Close()

	var products []Product
	for rows.Next() {
		product := Product{UserID: userID}
		if err := rows.Scan(
			&product.ID, &product.Name, &product.Category, &product.Notes,
			&product.StockControlState, &product.DefaultUnit,
			&product.StockBalance,
		); err != nil {
			return nil, fmt.Errorf("ler insumo: %w", err)
		}
		products = append(products, product)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("listar insumos: %w", err)
	}
	return products, nil
}

// SetOpeningStock passa um insumo da conta de pending para tracked e grava
// a abertura na unidade cadastrada. As duas mudanças são atômicas para que
// uma falha de gravação preserve o estado pendente. Com abertura zero, só
// o estado muda, pois o banco exige quantidade diferente de zero nos movimentos.
func (r *Repository) SetOpeningStock(ctx context.Context, userID string, input openingStockInput) error {
	const query = `
		WITH confirmed AS (
			UPDATE input_products
			SET stock_control_state = 'tracked'
			WHERE user_id = $1 AND id = $2 AND stock_control_state = 'pending'
			RETURNING id, user_id, default_unit
		), opening_movement AS (
			INSERT INTO stock_movements (
				user_id, product_id, movement_date, quantity, unit, source_type
			)
			SELECT user_id, id, $3, $4::text::numeric, default_unit, 'opening'
			FROM confirmed
			WHERE $4::text::numeric > 0
		)
		SELECT CASE
			WHEN EXISTS (SELECT 1 FROM confirmed) THEN 'confirmed'
			WHEN EXISTS (
				SELECT 1 FROM input_products WHERE user_id = $1 AND id = $2
			) THEN 'already_tracked'
			ELSE 'not_found'
		END
	`
	var outcome string
	err := r.pool.QueryRow(ctx, query, userID, input.ProductID, input.OpenedAt, input.Quantity.String()).Scan(&outcome)
	if err != nil {
		return fmt.Errorf("definir saldo inicial: %w", err)
	}

	switch outcome {
	case "confirmed":
		return nil
	case "already_tracked":
		return errOpeningStockAlreadySet
	case "not_found":
		return errProductNotFound
	default:
		return fmt.Errorf("definir saldo inicial: resultado inesperado %q", outcome)
	}
}
