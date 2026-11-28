// Coordena o registro HTTP da compra à vista para a conta da sessão.
package insumos

import (
	"net/http"

	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
)

type PurchaseHandler struct {
	service *PurchaseService
}

func NewPurchaseHandler(service *PurchaseService) *PurchaseHandler {
	return &PurchaseHandler{service: service}
}

func (h *PurchaseHandler) create(w http.ResponseWriter, r *http.Request) {
	principal, ok := auth.PrincipalFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Autenticação necessária")
		return
	}
	input, ok := decodePurchaseRequest(w, r)
	if !ok {
		return
	}
	purchase, err := h.service.create(r.Context(), principal.UserID, input)
	writePurchaseResponse(w, purchase, err)
}
