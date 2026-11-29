// Verifica as entradas HTTP do cadastro de insumos e do saldo inicial.
package insumos

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestDecodeCreateRequestRejectsInvalidInput(t *testing.T) {
	tests := []struct {
		name        string
		body        string
		contentType string
		status      int
	}{
		{"nome vazio", `{"name":"  ","category":"fertilizante","default_unit":"kg"}`, "application/json", http.StatusBadRequest},
		{"categoria desconhecida", `{"name":"Adubo","category":"outro","default_unit":"kg"}`, "application/json", http.StatusBadRequest},
		{"unidade ausente", `{"name":"Adubo","category":"fertilizante"}`, "application/json", http.StatusBadRequest},
		{"observação com caractere nulo", `{"name":"Adubo","category":"fertilizante","default_unit":"kg","notes":"\u0000"}`, "application/json", http.StatusBadRequest},
		{"estado definido pelo cliente", `{"name":"Adubo","category":"fertilizante","default_unit":"kg","stock_control_state":"tracked"}`, "application/json", http.StatusBadRequest},
		{"saldo inicial no cadastro", `{"name":"Adubo","category":"fertilizante","default_unit":"kg","initial_stock":0}`, "application/json", http.StatusBadRequest},
		{"corpo nulo", "null", "application/json", http.StatusBadRequest},
		{"tipo de mídia incorreto", "{}", "text/plain", http.StatusUnsupportedMediaType},
		{"corpo acima do limite", `{"notes":"` + strings.Repeat("a", 4096) + `"}`, "application/json", http.StatusRequestEntityTooLarge},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPost, "/input-products", strings.NewReader(tt.body))
			request.Header.Set("Content-Type", tt.contentType)
			response := httptest.NewRecorder()

			_, ok := decodeCreateRequest(response, request)

			assert.False(t, ok)
			assert.Equal(t, tt.status, response.Code)
		})
	}
}

func TestDecodeOpeningStockRequest(t *testing.T) {
	const productID = "123e4567-e89b-12d3-a456-426614174000"
	tests := []struct {
		name     string
		id       string
		body     string
		status   int
		quantity string
	}{
		{"estoque zerado", productID, `{"opened_at":"2026-11-01","quantity":"0"}`, http.StatusOK, "0.000000"},
		{"saldo fracionário", strings.ToUpper(productID), `{"opened_at":"2026-11-01","quantity":"10.125001"}`, http.StatusOK, "10.125001"},
		{"id inválido", "invalido", `{"opened_at":"2026-11-01","quantity":"1"}`, http.StatusBadRequest, ""},
		{"dia inválido", productID, `{"opened_at":"2026-11-31","quantity":"1"}`, http.StatusBadRequest, ""},
		{"quantidade ausente", productID, `{"opened_at":"2026-11-01"}`, http.StatusBadRequest, ""},
		{"quantidade negativa", productID, `{"opened_at":"2026-11-01","quantity":"-1"}`, http.StatusBadRequest, ""},
		{"precisão acima do limite", productID, `{"opened_at":"2026-11-01","quantity":"1.0000001"}`, http.StatusBadRequest, ""},
		{"unidade enviada pelo cliente", productID, `{"opened_at":"2026-11-01","quantity":"1","unit":"kg"}`, http.StatusBadRequest, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			request := httptest.NewRequest(http.MethodPatch, "/input-products/"+tt.id+"/opening-stock", strings.NewReader(tt.body))
			request.SetPathValue("id", tt.id)
			request.Header.Set("Content-Type", "application/json")
			response := httptest.NewRecorder()

			input, ok := decodeOpeningStockRequest(response, request)

			assert.Equal(t, tt.status, response.Code)
			if tt.status != http.StatusOK {
				assert.False(t, ok)
				return
			}
			require.True(t, ok)
			assert.Equal(t, productID, input.ProductID)
			assert.Equal(t, "2026-11-01", input.OpenedAt.Format("2006-01-02"))
			assert.Equal(t, tt.quantity, input.Quantity.String())
		})
	}
}
