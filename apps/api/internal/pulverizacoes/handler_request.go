// Valida a data civil, a observação e as quantidades informadas por produto.
package pulverizacoes

import (
	"errors"
	"net/http"
	"strings"

	"github.com/lucalopezz/agrofin/apps/api/internal/insumos"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/httpjson"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/uuid"
)

type applicationRequest struct {
	AppliedAt string `json:"applied_at"`
	Notes     string `json:"notes"`
	Inputs    []struct {
		ProductID string `json:"product_id"`
		Quantity  string `json:"quantity"`
	} `json:"inputs"`
}

func decodeApplication(w http.ResponseWriter, r *http.Request) (application, bool) {
	req, err := httpjson.Decode[applicationRequest](w, r)
	switch {
	case errors.Is(err, httpjson.ErrUnsupportedMediaType):
		writeError(w, 415, "Envie o corpo como application/json")
	case errors.Is(err, httpjson.ErrBodyTooLarge):
		writeError(w, 413, "Corpo da requisição excede 4 KiB")
	case err != nil || req == nil:
		writeError(w, 400, "Envie um objeto JSON com os dados da pulverização")
	default:
		return validateApplication(w, req)
	}
	return application{}, false
}

func validateApplication(w http.ResponseWriter, req *applicationRequest) (application, bool) {
	day, err := date.Parse(req.AppliedAt)
	if err != nil || day.IsZero() {
		writeError(w, 400, "Informe uma data válida em AAAA-MM-DD")
		return application{}, false
	}
	if strings.ContainsRune(req.Notes, 0) {
		writeError(w, 400, "Confira a observação")
		return application{}, false
	}
	if len(req.Inputs) == 0 {
		writeError(w, 400, "Informe pelo menos um insumo")
		return application{}, false
	}
	result := application{appliedAt: day, notes: strings.TrimSpace(req.Notes)}
	seen := make(map[string]bool, len(req.Inputs))
	for _, item := range req.Inputs {
		id, err := uuid.Normalize(item.ProductID)
		if err != nil {
			writeError(w, 400, "O identificador do insumo deve ser um UUID válido")
			return application{}, false
		}
		if seen[id] {
			writeError(w, 400, "Informe cada insumo uma vez por pulverização")
			return application{}, false
		}
		qty, ok := insumos.ParseQuantity(item.Quantity)
		if !ok {
			writeError(w, 400, "Informe uma quantidade positiva com até seis casas decimais")
			return application{}, false
		}
		seen[id] = true
		result.inputs = append(result.inputs, input{productID: id, quantity: qty})
	}
	return result, true
}
