// Valida o corpo da compra à vista antes de chamar o serviço.
package insumos

import (
	"errors"
	"net/http"
	"strings"

	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/httpjson"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/money"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/uuid"
)

type purchaseRequest struct {
	ProductID     string `json:"product_id"`
	PurchasedAt   string `json:"purchased_at"`
	Quantity      string `json:"quantity"`
	UnitCostCents int64  `json:"unit_cost_cents"`
	SupplierName  string `json:"supplier_name"`
	Notes         string `json:"notes"`
}

func decodePurchaseRequest(w http.ResponseWriter, r *http.Request) (purchaseInput, bool) {
	request, err := httpjson.Decode[purchaseRequest](w, r)
	switch {
	case errors.Is(err, httpjson.ErrUnsupportedMediaType):
		writeError(w, http.StatusUnsupportedMediaType, "Envie o corpo como application/json")
		return purchaseInput{}, false
	case errors.Is(err, httpjson.ErrBodyTooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "Corpo da requisição excede 4 KiB")
		return purchaseInput{}, false
	case err != nil || request == nil:
		writeError(w, http.StatusBadRequest, "Envie um único objeto JSON com os dados da compra")
		return purchaseInput{}, false
	}

	productID, err := uuid.Normalize(request.ProductID)
	if err != nil {
		writeError(w, http.StatusBadRequest, "O identificador do insumo deve ser um UUID válido")
		return purchaseInput{}, false
	}
	purchasedAt, err := date.Parse(request.PurchasedAt)
	if err != nil || purchasedAt.IsZero() {
		writeError(w, http.StatusBadRequest, "A data da compra deve usar AAAA-MM-DD")
		return purchaseInput{}, false
	}
	qty, ok := ParseQuantity(request.Quantity)
	if !ok {
		writeError(w, http.StatusBadRequest, "Informe uma quantidade positiva em texto decimal, com até seis casas decimais")
		return purchaseInput{}, false
	}
	if !money.IsPositiveCents(request.UnitCostCents) || request.UnitCostCents > maxPurchaseCents {
		writeError(w, http.StatusBadRequest, "Informe um custo unitário válido em centavos")
		return purchaseInput{}, false
	}
	supplier := strings.TrimSpace(request.SupplierName)
	notes := strings.TrimSpace(request.Notes)
	// O PostgreSQL não representa o caractere nulo nas colunas de texto.
	if strings.ContainsRune(supplier, 0) || strings.ContainsRune(notes, 0) {
		writeError(w, http.StatusBadRequest, "Confira o fornecedor e a observação")
		return purchaseInput{}, false
	}
	return purchaseInput{
		ProductID:     productID,
		PurchasedAt:   purchasedAt,
		Quantity:      qty,
		UnitCostCents: request.UnitCostCents,
		SupplierName:  supplier,
		Notes:         notes,
	}, true
}
