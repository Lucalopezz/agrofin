// Converte insumos e erros de persistência em respostas HTTP.
package insumos

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
)

type productResponse struct {
	ID                string   `json:"id"`
	Name              string   `json:"name"`
	Category          Category `json:"category"`
	DefaultUnit       string   `json:"default_unit"`
	Notes             string   `json:"notes,omitempty"`
	StockControlState string   `json:"stock_control_state"`
	StockBalance      *string  `json:"stock_balance"`
}

type errorResponse struct {
	Error string `json:"error"`
}

func newProductResponse(product Product) productResponse {
	return productResponse{
		ID:                product.ID,
		Name:              product.Name,
		Category:          product.Category,
		DefaultUnit:       product.DefaultUnit,
		Notes:             product.Notes,
		StockControlState: product.StockControlState,
		StockBalance:      product.StockBalance,
	}
}

func writeListResponse(w http.ResponseWriter, products []Product) {
	// A conta sem insumos recebe uma lista vazia, mesmo quando o repositório retorna nil.
	response := make([]productResponse, 0, len(products))
	for _, product := range products {
		response = append(response, newProductResponse(product))
	}
	writeJSON(w, http.StatusOK, response)
}

// writeOpeningStockResponse confirma a abertura com 204. O cliente consulta
// a listagem para obter o saldo, que também incorpora compras e baixas.
func writeOpeningStockResponse(w http.ResponseWriter, err error) {
	switch {
	case err == nil:
		w.WriteHeader(http.StatusNoContent)
	case errors.Is(err, errProductNotFound):
		writeError(w, http.StatusNotFound, "Insumo não encontrado")
	case errors.Is(err, errOpeningStockAlreadySet):
		writeError(w, http.StatusConflict, "O saldo inicial já foi definido")
	default:
		writePersistenceError(w, err)
	}
}

func writePersistenceError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, context.DeadlineExceeded):
		writeError(w, http.StatusGatewayTimeout, "Tempo para processar insumos esgotado")
	case errors.Is(err, context.Canceled):
		writeError(w, http.StatusRequestTimeout, "Requisição cancelada")
	default:
		// Erros do driver podem carregar dados privados da conta.
		log.Print("erro de persistência de insumos")
		writeError(w, http.StatusInternalServerError, "Não foi possível processar os insumos")
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, errorResponse{Error: message})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Print("erro ao escrever resposta de insumos")
	}
}

func writeStockAdjustmentResponse(w http.ResponseWriter, delta string, err error) {
	switch {
	case err == nil:
		writeJSON(w, http.StatusCreated, map[string]string{"adjustment": delta})
	case errors.Is(err, errProductNotFound):
		writeError(w, http.StatusNotFound, "Insumo não encontrado")
	case errors.Is(err, errStockPending):
		writeError(w, http.StatusConflict, "Defina o saldo inicial antes de ajustar o estoque")
	case errors.Is(err, errStockUnchanged):
		writeError(w, http.StatusConflict, "A quantidade contada já corresponde ao saldo na data informada")
	case errors.Is(err, errAdjustmentRange):
		writeError(w, http.StatusBadRequest, "A diferença excede o limite de quantidade do ajuste")
	default:
		writePersistenceError(w, err)
	}
}
