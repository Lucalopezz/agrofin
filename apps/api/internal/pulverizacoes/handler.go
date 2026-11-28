// Registra e atende a criação de pulverizações pela conta autenticada.
package pulverizacoes

import (
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
)

func RegisterRoutes(mux *http.ServeMux, pool *pgxpool.Pool, requireSession func(http.Handler) http.Handler) {
	repo := repository{pool: pool}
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
