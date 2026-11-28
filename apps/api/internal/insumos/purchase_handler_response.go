// Serializa o resultado da compra e traduz erros de domínio em respostas HTTP.
package insumos

import (
	"errors"
	"net/http"

	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
)

type purchaseResponse struct {
	ID            string `json:"id"`
	ProductID     string `json:"product_id"`
	PurchasedAt   string `json:"purchased_at"`
	PaidAt        string `json:"paid_at"`
	Quantity      string `json:"quantity"`
	Unit          string `json:"unit"`
	UnitCostCents int64  `json:"unit_cost_cents"`
	AmountCents   int64  `json:"amount_cents"`
	SupplierName  string `json:"supplier_name,omitempty"`
	Notes         string `json:"notes,omitempty"`
}

func writePurchaseResponse(w http.ResponseWriter, p purchase, err error) {
	switch {
	case errors.Is(err, errProductNotFound):
		writeError(w, http.StatusNotFound, "Insumo não encontrado")
	case errors.Is(err, errPurchaseTotal):
		writeError(w, http.StatusBadRequest, "O total da compra deve caber no limite e ser de pelo menos um centavo")
	case err != nil:
		writePersistenceError(w, err)
	default:
		day := p.PurchasedAt.Format(date.Layout)
		writeJSON(w, http.StatusCreated, purchaseResponse{
			ID:            p.ID,
			ProductID:     p.ProductID,
			PurchasedAt:   day,
			PaidAt:        day,
			Quantity:      p.Quantity.String(),
			Unit:          p.Unit,
			UnitCostCents: p.UnitCostCents,
			AmountCents:   p.AmountCents,
			SupplierName:  p.SupplierName,
			Notes:         p.Notes,
		})
	}
}
