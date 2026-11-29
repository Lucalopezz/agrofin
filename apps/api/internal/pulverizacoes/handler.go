// Registra as rotas de criação, consulta e correção de pulverizações da conta.
package pulverizacoes

import (
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
)

func RegisterRoutes(mux *http.ServeMux, pool *pgxpool.Pool, requireSession func(http.Handler) http.Handler) {
	repo := repository{pool: pool}
	mux.Handle("PATCH /spray-applications/{id}/inputs/{productID}", requireSession(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := auth.PrincipalFromContext(r.Context())
		if !ok {
			writeError(w, http.StatusUnauthorized, "Autenticação necessária")
			return
		}
		correction, ok := decodeInputCorrection(w, r)
		if !ok {
			return
		}
		err := repo.correctInput(r.Context(), principal.UserID, correction)
		switch {
		case errors.Is(err, errInputNotFound):
			writeError(w, http.StatusNotFound, "Insumo da pulverização não encontrado")
		case err != nil:
			writePersistenceError(w, err)
		default:
			w.WriteHeader(http.StatusNoContent)
		}
	})))
	mux.Handle("GET /spray-applications", requireSession(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := auth.PrincipalFromContext(r.Context())
		if !ok {
			writeError(w, http.StatusUnauthorized, "Autenticação necessária")
			return
		}
		start, end, ok := decodePeriod(w, r)
		if !ok {
			return
		}
		applications, err := repo.list(r.Context(), principal.UserID, start, end)
		if err != nil {
			writePersistenceError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, applications)
	})))
	mux.Handle("POST /spray-applications", requireSession(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		principal, ok := auth.PrincipalFromContext(r.Context())
		if !ok {
			writeError(w, http.StatusUnauthorized, "Autenticação necessária")
			return
		}
		application, ok := decodeApplication(w, r)
		if !ok {
			return
		}
		id, err := repo.create(r.Context(), principal.UserID, application)
		writeCreated(w, id, err)
	})))
}
