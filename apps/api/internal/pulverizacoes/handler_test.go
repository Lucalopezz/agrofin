// Verifica a gravação, a consulta e as correções de pulverizações por conta.
package pulverizacoes

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func postApplication(mux *http.ServeMux, userID, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/spray-applications", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req = req.WithContext(auth.WithPrincipal(req.Context(), auth.Principal{UserID: userID}))
	res := httptest.NewRecorder()
	mux.ServeHTTP(res, req)
	return res
}

func TestRejectInvalidApplication(t *testing.T) {
	mux := http.NewServeMux()
	RegisterRoutes(mux, nil, func(h http.Handler) http.Handler { return h })
	id := uuid.NewString()
	item := fmt.Sprintf(`{"product_id":%q,"quantity":"1"}`, id)
	for _, tt := range []struct{ name, day, items string }{
		{"data inválida", "2026-02-30", item},
		{"sem itens", "2026-11-20", ""},
		{"produto repetido", "2026-11-20", item + "," + item},
		{"produto inválido", "2026-11-20", strings.Replace(item, id, "inválido", 1)},
		{"quantidade zero", "2026-11-20", strings.Replace(item, `"1"`, `"0"`, 1)},
		{"precisão excessiva", "2026-11-20", strings.Replace(item, `"1"`, `"1.0000001"`, 1)},
	} {
		t.Run(tt.name, func(t *testing.T) {
			body := fmt.Sprintf(`{"applied_at":%q,"inputs":[%s]}`, tt.day, tt.items)
			assert.Equal(t, http.StatusBadRequest, postApplication(mux, id, body).Code)
		})
	}
	invalidMoon := fmt.Sprintf(`{"applied_at":"2026-11-20","moon_phase":"inválida","inputs":[%s]}`, item)
	bad := postApplication(mux, id, invalidMoon)
	assert.Equal(t, http.StatusBadRequest, bad.Code)
	assert.Contains(t, bad.Body.String(), "Informe uma fase da Lua válida")
	assert.Equal(t, http.StatusUnauthorized, postApplication(mux, "", "{}").Code)
}

func TestCreateApplicationIntegration(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("configure TEST_DATABASE_URL com um banco migrado")
	}
	ctx := t.Context()
	pool, err := pgxpool.New(ctx, url)
	require.NoError(t, err)
	t.Cleanup(pool.Close)
	owner, other := uuid.NewString(), uuid.NewString()
	t.Cleanup(func() {
		// Os dados deste teste podem coexistir com outras contas no mesmo banco.
		for _, table := range []string{"spraying_input_corrections", "stock_movements", "spraying_inputs", "spray_applications", "input_products"} {
			_, err := pool.Exec(context.Background(), "DELETE FROM "+table+" WHERE user_id IN ($1,$2)", owner, other)
			assert.NoError(t, err)
		}
		_, err := pool.Exec(context.Background(), "DELETE FROM users WHERE id IN ($1,$2)", owner, other)
		assert.NoError(t, err)
	})
	for _, id := range []string{owner, other} {
		_, err := pool.Exec(ctx, "INSERT INTO users (id,login_name,name,password_hash) VALUES ($1,$2,'Teste','teste')", id, "pulv-"+id)
		require.NoError(t, err)
	}
	product := func(userID, unit string) string {
		t.Helper()
		var id string
		err := pool.QueryRow(ctx, `
            INSERT INTO input_products (user_id,name,category,default_unit)
            VALUES ($1,'Produto','defensivo',$2) RETURNING id`, userID, unit).Scan(&id)
		require.NoError(t, err)
		return id
	}
	liters, kilos, foreign := product(owner, "L"), product(owner, "kg"), product(other, "g")
	mux := http.NewServeMux()
	RegisterRoutes(mux, pool, func(h http.Handler) http.Handler { return h })
	body := fmt.Sprintf(`{"applied_at":"2026-11-21","notes":" Pomar ","moon_phase":"waxing_gibbous","inputs":[
        {"product_id":%q,"quantity":"0.000001"},{"product_id":%q,"quantity":"3.5"}]}`, liters, kilos)
	for _, badID := range []string{foreign, uuid.NewString()} {
		res := postApplication(mux, owner, strings.Replace(body, kilos, badID, 1))
		require.Equal(t, http.StatusNotFound, res.Code, res.Body.String())
	}
	// O segundo item inválido deve desfazer tanto o cabeçalho como o primeiro uso.
	for _, table := range []string{"spray_applications", "spraying_inputs", "stock_movements"} {
		var count int
		require.NoError(t, pool.QueryRow(ctx, "SELECT count(*) FROM "+table+" WHERE user_id=$1", owner).Scan(&count))
		require.Zero(t, count)
	}
	res := postApplication(mux, owner, body)
	require.Equal(t, http.StatusCreated, res.Code, res.Body.String())
	var created struct {
		ID string `json:"id"`
	}
	require.NoError(t, json.Unmarshal(res.Body.Bytes(), &created))
	require.NoError(t, uuid.Validate(created.ID))
	var matches int
	err = pool.QueryRow(ctx, `
        SELECT count(*) FROM spray_applications a
        JOIN spraying_inputs i ON i.spray_application_id=a.id
        JOIN input_products p ON p.id=i.product_id
        JOIN stock_movements m ON m.spraying_input_id=i.id
        WHERE a.id=$1 AND a.user_id=$2 AND a.applied_at='2026-11-21' AND a.notes='Pomar'
          AND m.movement_date=a.applied_at AND m.quantity=-i.quantity AND m.source_type='spraying'
          AND m.unit=i.unit AND i.unit=p.default_unit AND p.stock_control_state='pending'
          AND ((p.id=$3 AND i.quantity=0.000001) OR (p.id=$4 AND i.quantity=3.5))
    `, created.ID, owner, liters, kilos).Scan(&matches)
	require.NoError(t, err)
	assert.Equal(t, 2, matches)

	// O mesmo dia inclui aplicações de várias contas, mas só a própria conta pode lê-las.
	otherBody := fmt.Sprintf(`{"applied_at":"2026-11-21","inputs":[{"product_id":%q,"quantity":"1"}]}`, foreign)
	require.Equal(t, http.StatusCreated, postApplication(mux, other, otherBody).Code)
	laterBody := strings.Replace(body, `"moon_phase":"waxing_gibbous",`, "", 1)
	laterBody = strings.Replace(laterBody, "2026-11-21", "2026-11-22", 1)
	require.Equal(t, http.StatusCreated, postApplication(mux, owner, laterBody).Code)

	get := func(userID, query string, status int) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(http.MethodGet, "/spray-applications?"+query, nil)
		req = req.WithContext(auth.WithPrincipal(req.Context(), auth.Principal{UserID: userID}))
		res := httptest.NewRecorder()
		mux.ServeHTTP(res, req)
		require.Equal(t, status, res.Code, res.Body.String())
		return res
	}
	const singleDay = "start_date=2026-11-21&end_date=2026-11-21"
	get("", singleDay, http.StatusUnauthorized)
	get(owner, "start_date=2026-11-22&end_date=2026-11-21", http.StatusBadRequest)
	get(owner, singleDay+"&start_date=2026-11-20", http.StatusBadRequest)
	empty := get(owner, "start_date=2026-11-23&end_date=2026-11-30", http.StatusOK)
	assert.JSONEq(t, "[]", empty.Body.String())

	history := get(owner, singleDay, http.StatusOK)
	var records []applicationRecord
	require.NoError(t, json.Unmarshal(history.Body.Bytes(), &records))
	require.Len(t, records, 1)
	assert.Equal(t, created.ID, records[0].ID)
	assert.Equal(t, "2026-11-21", records[0].AppliedAt)
	assert.Equal(t, "Pomar", records[0].Notes)
	require.NotNil(t, records[0].MoonPhase)
	assert.Equal(t, "waxing_gibbous", *records[0].MoonPhase)
	withoutPhase := get(owner, "start_date=2026-11-22&end_date=2026-11-22", http.StatusOK)
	assert.NotContains(t, withoutPhase.Body.String(), "moon_phase")
	assert.ElementsMatch(t, []usedInput{
		{ProductID: liters, ProductName: "Produto", Quantity: "0.000001", Unit: "L"},
		{ProductID: kilos, ProductName: "Produto", Quantity: "3.500000", Unit: "kg"},
	}, records[0].Inputs)

	correct := func(userID, productID, quantity string, status int) {
		t.Helper()
		path := "/spray-applications/" + created.ID + "/inputs/" + productID
		req := httptest.NewRequest(http.MethodPatch, path, strings.NewReader(fmt.Sprintf(`{"quantity":%q}`, quantity)))
		req.Header.Set("Content-Type", "application/json")
		req = req.WithContext(auth.WithPrincipal(req.Context(), auth.Principal{UserID: userID}))
		res := httptest.NewRecorder()
		mux.ServeHTTP(res, req)
		require.Equal(t, status, res.Code, res.Body.String())
	}
	correct("", kilos, "2", http.StatusUnauthorized)
	correct(other, kilos, "2", http.StatusNotFound)
	correct(owner, foreign, "2", http.StatusNotFound)
	correct(owner, kilos, "0", http.StatusBadRequest)
	correct(owner, kilos, "2", http.StatusNoContent)
	correct(owner, kilos, "2.25", http.StatusNoContent)
	correct(owner, kilos, "2.250000", http.StatusNoContent)

	history = get(owner, singleDay, http.StatusOK)
	records = nil
	require.NoError(t, json.Unmarshal(history.Body.Bytes(), &records))
	require.Len(t, records, 1)
	require.Equal(t, created.ID, records[0].ID)
	assert.Equal(t, "2026-11-21", records[0].AppliedAt)
	assert.Equal(t, "Pomar", records[0].Notes)
	require.NotNil(t, records[0].MoonPhase)
	assert.Equal(t, "waxing_gibbous", *records[0].MoonPhase)
	var item usedInput
	for _, input := range records[0].Inputs {
		if input.ProductID == kilos {
			item = input
		}
	}
	assert.Equal(t, "2.250000", item.Quantity)
	require.Len(t, item.Corrections, 2)
	assert.Equal(t, "3.500000", item.Corrections[0].PreviousQuantity)
	assert.Equal(t, "2.000000", item.Corrections[0].CorrectedQuantity)
	assert.Equal(t, "2.000000", item.Corrections[1].PreviousQuantity)
	assert.Equal(t, "2.250000", item.Corrections[1].CorrectedQuantity)

	// A correção acrescenta movimentos de diferença e mantém a baixa original.
	var total, original string
	err = pool.QueryRow(ctx, `
		SELECT sum(quantity)::text, max(quantity) FILTER (WHERE source_type = 'spraying')::text
		FROM stock_movements WHERE user_id = $1 AND product_id = $2 AND movement_date = '2026-11-21'
	`, owner, kilos).Scan(&total, &original)
	require.NoError(t, err)
	assert.Equal(t, "-2.250000", total)
	assert.Equal(t, "-3.500000", original)
}
