// Consulta aplicações e quantidades usadas em um período da conta.
package pulverizacoes

import (
	"context"
	"time"

	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
)

type applicationRecord struct {
	ID        string      `json:"id"`
	AppliedAt string      `json:"applied_at"`
	Notes     string      `json:"notes,omitempty"`
	MoonPhase *string     `json:"moon_phase,omitempty"`
	Inputs    []usedInput `json:"inputs"`
}

type usedInput struct {
	ProductID   string               `json:"product_id"`
	ProductName string               `json:"product_name"`
	Quantity    string               `json:"quantity"`
	Unit        string               `json:"unit"`
	Corrections []quantityCorrection `json:"corrections,omitempty"`
}

type quantityCorrection struct {
	PreviousQuantity  string    `json:"previous_quantity"`
	CorrectedQuantity string    `json:"corrected_quantity"`
	CreatedAt         time.Time `json:"created_at"`
}

func (repo repository) list(ctx context.Context, userID string, start, end time.Time) ([]applicationRecord, error) {
	// A unidade vem do item histórico. O JOIN busca apenas o nome atual do produto.
	rows, err := repo.pool.Query(ctx, `
		SELECT a.id, a.applied_at, COALESCE(a.notes, ''), a.moon_phase,
			i.product_id, p.name, i.quantity::text, i.unit, corrections.items
		FROM spray_applications a
		JOIN spraying_inputs i ON i.user_id = a.user_id AND i.spray_application_id = a.id
		JOIN input_products p ON p.user_id = i.user_id AND p.id = i.product_id
		LEFT JOIN LATERAL (
			SELECT jsonb_agg(jsonb_build_object(
				'previous_quantity', c.previous_quantity::text,
				'corrected_quantity', c.corrected_quantity::text,
				'created_at', c.created_at
			) ORDER BY c.id) AS items
			FROM spraying_input_corrections c
			WHERE c.spraying_input_id = i.id
		) corrections ON true
		WHERE a.user_id = $1 AND a.applied_at BETWEEN $2 AND $3
		ORDER BY a.applied_at DESC, a.created_at DESC, a.id, p.name, i.product_id
	`, userID, start, end)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	applications := make([]applicationRecord, 0)
	for rows.Next() {
		var app applicationRecord
		var day time.Time
		var item usedInput
		if err := rows.Scan(
			&app.ID, &day, &app.Notes, &app.MoonPhase,
			&item.ProductID, &item.ProductName, &item.Quantity, &item.Unit, &item.Corrections,
		); err != nil {
			return nil, err
		}
		// A ordenação mantém juntas todas as linhas de uma mesma aplicação.
		if len(applications) == 0 || applications[len(applications)-1].ID != app.ID {
			app.AppliedAt = day.Format(date.Layout)
			applications = append(applications, app)
		}
		current := &applications[len(applications)-1]
		current.Inputs = append(current.Inputs, item)
	}
	return applications, rows.Err()
}
