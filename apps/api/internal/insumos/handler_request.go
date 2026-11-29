// Valida os dados HTTP de cadastro, abertura e ajuste de estoque.
package insumos

import (
	"errors"
	"net/http"
	"strings"

	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/httpjson"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/uuid"
)

type createRequest struct {
	Name        string `json:"name"`
	Category    string `json:"category"`
	DefaultUnit string `json:"default_unit"`
	Notes       string `json:"notes"`
}

type openingStockRequest struct {
	OpenedAt string `json:"opened_at"`
	Quantity string `json:"quantity"`
}

func decodeCreateRequest(w http.ResponseWriter, r *http.Request) (CreateInput, bool) {
	request, err := httpjson.Decode[createRequest](w, r)
	switch {
	case errors.Is(err, httpjson.ErrUnsupportedMediaType):
		writeError(w, http.StatusUnsupportedMediaType, "Envie o corpo como application/json")
		return CreateInput{}, false
	case errors.Is(err, httpjson.ErrBodyTooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "Corpo da requisição excede 4 KiB")
		return CreateInput{}, false
	case err != nil || request == nil:
		writeError(w, http.StatusBadRequest, "Envie um único objeto JSON com os campos do insumo")
		return CreateInput{}, false
	}

	input := CreateInput{
		Name:        strings.TrimSpace(request.Name),
		Category:    Category(strings.TrimSpace(request.Category)),
		DefaultUnit: strings.TrimSpace(request.DefaultUnit),
		Notes:       strings.TrimSpace(request.Notes),
	}
	// PostgreSQL não representa o caractere nulo em TEXT. Rejeitá-lo aqui
	// trata o valor como erro da entrada, inclusive quando veio escapado no JSON.
	switch {
	case input.Name == "" || strings.ContainsRune(input.Name, 0):
		writeError(w, http.StatusBadRequest, "Informe um nome válido para o insumo")
	case input.Category != CategoryFertilizer && input.Category != CategoryPesticide:
		writeError(w, http.StatusBadRequest, "A categoria deve ser fertilizante ou defensivo")
	case input.DefaultUnit == "" || strings.ContainsRune(input.DefaultUnit, 0):
		writeError(w, http.StatusBadRequest, "Informe uma unidade padrão válida para o insumo")
	case strings.ContainsRune(input.Notes, 0):
		writeError(w, http.StatusBadRequest, "Informe uma observação válida para o insumo")
	default:
		return input, true
	}
	return CreateInput{}, false
}

// decodeOpeningStockRequest combina o ID da URL com a data e a quantidade do
// JSON. A quantidade zero é válida quando o cliente sabe que começou sem estoque.
// Em caso de erro, escreve a resposta HTTP e retorna false para encerrar o handler.
func decodeOpeningStockRequest(w http.ResponseWriter, r *http.Request) (openingStockInput, bool) {
	request, err := httpjson.Decode[openingStockRequest](w, r)
	switch {
	case errors.Is(err, httpjson.ErrUnsupportedMediaType):
		writeError(w, http.StatusUnsupportedMediaType, "Envie o corpo como application/json")
		return openingStockInput{}, false
	case errors.Is(err, httpjson.ErrBodyTooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "Corpo da requisição excede 4 KiB")
		return openingStockInput{}, false
	case err != nil || request == nil:
		writeError(w, http.StatusBadRequest, "Envie um único objeto JSON com a data e a quantidade do saldo inicial")
		return openingStockInput{}, false
	}

	productID, err := uuid.Normalize(r.PathValue("id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "O identificador do insumo deve ser um UUID válido")
		return openingStockInput{}, false
	}

	openedAt, err := date.Parse(request.OpenedAt)
	if err != nil || openedAt.IsZero() {
		writeError(w, http.StatusBadRequest, "A data do saldo inicial deve usar AAAA-MM-DD")
		return openingStockInput{}, false
	}

	quantity, ok := parseNonNegativeQuantity(request.Quantity)
	if !ok {
		writeError(w, http.StatusBadRequest, "Informe zero ou uma quantidade positiva em texto decimal, com até seis casas decimais")
		return openingStockInput{}, false
	}

	return openingStockInput{
		ProductID: productID,
		OpenedAt:  openedAt,
		Quantity:  quantity,
	}, true
}

func decodeStockAdjustment(w http.ResponseWriter, r *http.Request) (stockAdjustmentInput, bool) {
	type request struct {
		CountedAt string `json:"counted_at"`
		Quantity  string `json:"quantity"`
		Reason    string `json:"reason"`
	}
	body, err := httpjson.Decode[request](w, r)
	switch {
	case errors.Is(err, httpjson.ErrUnsupportedMediaType):
		writeError(w, http.StatusUnsupportedMediaType, "Envie o corpo como application/json")
	case errors.Is(err, httpjson.ErrBodyTooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "Corpo da requisição excede 4 KiB")
	case err != nil || body == nil:
		writeError(w, http.StatusBadRequest, "Envie os dados da contagem")
	default:
		productID, idErr := uuid.Normalize(r.PathValue("id"))
		day, dateErr := date.Parse(body.CountedAt)
		quantity, validQuantity := parseNonNegativeQuantity(body.Quantity)
		reason := strings.TrimSpace(body.Reason)
		switch {
		case idErr != nil:
			writeError(w, http.StatusBadRequest, "O identificador do insumo deve ser um UUID válido")
		case dateErr != nil || day.IsZero():
			writeError(w, http.StatusBadRequest, "Informe a data da contagem em AAAA-MM-DD")
		case !validQuantity:
			writeError(w, http.StatusBadRequest, "Informe zero ou uma quantidade positiva com até seis casas decimais")
		case reason == "" || strings.ContainsRune(reason, 0):
			writeError(w, http.StatusBadRequest, "Informe o motivo do ajuste")
		default:
			return stockAdjustmentInput{productID: productID, countedAt: day, quantity: quantity, reason: reason}, true
		}
	}
	return stockAdjustmentInput{}, false
}
