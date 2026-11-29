// Registra as rotas de insumos protegidas por sessão.
package insumos

import "net/http"

func RegisterRoutes(mux *http.ServeMux, h *Handler, requireSession func(http.Handler) http.Handler) {
	mux.Handle("POST /input-products", requireSession(http.HandlerFunc(h.create)))
	mux.Handle("GET /input-products", requireSession(http.HandlerFunc(h.list)))
	mux.Handle("PATCH /input-products/{id}/opening-stock", requireSession(http.HandlerFunc(h.setOpeningStock)))
	mux.Handle("POST /input-products/{id}/stock-adjustments", requireSession(http.HandlerFunc(h.adjustStock)))
}

func RegisterPurchaseRoutes(mux *http.ServeMux, h *PurchaseHandler, requireSession func(http.Handler) http.Handler) {
	mux.Handle("POST /input-purchases", requireSession(http.HandlerFunc(h.create)))
}
