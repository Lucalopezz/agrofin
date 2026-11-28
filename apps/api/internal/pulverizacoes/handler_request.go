// Valida períodos de consulta e os campos enviados ao registrar uma pulverização.
package pulverizacoes

import (
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/lucalopezz/agrofin/apps/api/internal/insumos"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/httpjson"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/uuid"
)

func decodePeriod(w http.ResponseWriter, r *http.Request) (time.Time, time.Time, bool) {
	query, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil || len(query) != 2 || len(query["start_date"]) != 1 || len(query["end_date"]) != 1 {
		writeError(w, http.StatusBadRequest, "Informe start_date e end_date uma única vez")
		return time.Time{}, time.Time{}, false
	}
	start, startErr := date.Parse(query.Get("start_date"))
	end, endErr := date.Parse(query.Get("end_date"))
	if startErr != nil || endErr != nil || start.IsZero() || end.IsZero() || end.Before(start) {
		writeError(w, http.StatusBadRequest, "Informe um período válido em AAAA-MM-DD")
		return time.Time{}, time.Time{}, false
	}
	return start, end, true
}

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
