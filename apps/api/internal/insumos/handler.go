// Coordena o cadastro, a consulta e os ajustes de estoque da conta.
package insumos

import (
	"net/http"

	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	// O vínculo com a conta vem do principal confirmado pelo middleware.
	principal, ok := auth.PrincipalFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Autenticação necessária")
		return
	}
	input, ok := decodeCreateRequest(w, r)
	if !ok {
		return
	}

	product, err := h.service.Create(r.Context(), principal.UserID, input)
	if err != nil {
		writePersistenceError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, newProductResponse(product))
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	principal, ok := auth.PrincipalFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Autenticação necessária")
		return
	}

	products, err := h.service.List(r.Context(), principal.UserID)
	if err != nil {
		writePersistenceError(w, err)
		return
	}
	writeListResponse(w, products)
}

// setOpeningStock atende PATCH /input-products/{id}/opening-stock.
// O saldo de abertura representa o que havia antes das compras e baixas
// registradas. A conta é identificada pela sessão.
func (h *Handler) setOpeningStock(w http.ResponseWriter, r *http.Request) {
	principal, ok := auth.PrincipalFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Autenticação necessária")
		return
	}
	input, ok := decodeOpeningStockRequest(w, r)
	if !ok {
		return
	}

	err := h.service.setOpeningStock(r.Context(), principal.UserID, input)
	writeOpeningStockResponse(w, err)
}

func (h *Handler) adjustStock(w http.ResponseWriter, r *http.Request) {
	principal, ok := auth.PrincipalFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Autenticação necessária")
		return
	}
	input, ok := decodeStockAdjustment(w, r)
	if !ok {
		return
	}
	delta, err := h.service.adjustStock(r.Context(), principal.UserID, input)
	writeStockAdjustmentResponse(w, delta, err)
}
