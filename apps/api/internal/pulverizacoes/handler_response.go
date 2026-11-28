// Converte resultados e falhas de persistência em respostas públicas da API.
package pulverizacoes

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
)

func writeCreated(w http.ResponseWriter, id string, err error) {
	switch {
	case err == nil:
		writeJSON(w, http.StatusCreated, map[string]string{"id": id})
	case errors.Is(err, errProductNotFound):
		writeError(w, http.StatusNotFound, "Insumo não encontrado")
	default:
		writePersistenceError(w, err)
	}
}

func writePersistenceError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, context.Canceled):
		writeError(w, http.StatusRequestTimeout, "Requisição cancelada")
	case errors.Is(err, context.DeadlineExceeded):
		writeError(w, http.StatusGatewayTimeout, "Tempo para processar pulverizações esgotado")
	default:
		log.Print("erro de persistência de pulverização")
		writeError(w, http.StatusInternalServerError, "Não foi possível processar as pulverizações")
	}
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Print("erro ao escrever resposta de pulverização")
	}
}
