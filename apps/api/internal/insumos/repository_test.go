// Verifica o cadastro, as compras e os movimentos manuais de estoque entre contas.
package insumos

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
	"github.com/lucalopezz/agrofin/apps/api/internal/financialcipher"
)

func TestProductsIntegration(t *testing.T) {
	databaseURL := os.Getenv("TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("configure TEST_DATABASE_URL com um banco de teste migrado")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	pool, err := pgxpool.New(ctx, databaseURL)
	require.NoError(t, err)
	t.Cleanup(pool.Close)

	const origin = "http://localhost:5173"
	const path = "/input-products"
	suffix := uuid.NewString()[:8]
	logins := []string{"insumos-a-" + suffix, "insumos-b-" + suffix}
	t.Cleanup(func() {
		// O prazo de limpeza independe da requisição que falhou.
		cleanupCtx, cleanupCancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cleanupCancel()
		for _, table := range []string{
			"stock_movements", "input_purchase_payments", "purchase_items", "input_purchases", "input_products",
		} {
			_, err := pool.Exec(cleanupCtx, "DELETE FROM "+table+" WHERE user_id IN (SELECT id FROM users WHERE login_name = ANY($1))", logins)
			assert.NoError(t, err)
		}
		_, err := pool.Exec(cleanupCtx, "DELETE FROM users WHERE login_name = ANY($1)", logins)
		assert.NoError(t, err)
	})

	authService := auth.NewService(auth.NewRepository(pool))
	middleware := auth.NewMiddleware(authService, false)
	mux := http.NewServeMux()
	auth.RegisterRoutes(mux, auth.NewHandler(authService, auth.HandlerConfig{}), middleware.RequireSession)
	RegisterRoutes(mux, NewHandler(NewService(NewRepository(pool))), middleware.RequireSession)
	keys, err := financialcipher.NewKeyring("v1", map[string][]byte{"v1": bytes.Repeat([]byte{7}, 32)})
	require.NoError(t, err)
	cipher, err := NewPurchaseCipher(keys)
	require.NoError(t, err)
	purchaseRepo := NewPurchaseRepository(pool)
	RegisterPurchaseRoutes(mux, NewPurchaseHandler(NewPurchaseService(purchaseRepo, cipher)), middleware.RequireSession)
	server := auth.RequireSameOrigin(origin, mux)

	request := func(method, path, body string, cookie *http.Cookie, sendMarker bool, status int) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequestWithContext(ctx, method, path, strings.NewReader(body))
		if cookie != nil {
			req.AddCookie(cookie)
		}
		if method == http.MethodPost || method == http.MethodPatch {
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("Origin", origin)
			if sendMarker {
				req.Header.Set("X-Agrofin-Request", "1")
			}
		}
		response := httptest.NewRecorder()
		server.ServeHTTP(response, req)
		require.Equal(t, status, response.Code, "%s %s: %s", method, path, response.Body)
		return response
	}
	login := func(loginName string) *http.Cookie {
		t.Helper()
		const password = "senha-de-teste-insumos"
		require.NoError(t, authService.RegisterManager(ctx, "Cliente de teste", loginName, password))
		response := request(http.MethodPost, "/auth/login",
			`{"login_name":"`+loginName+`","password":"`+password+`"}`,
			nil, true, http.StatusOK,
		)
		result := response.Result()
		defer result.Body.Close()
		cookies := result.Cookies()
		require.Len(t, cookies, 1)
		return cookies[0]
	}
	create := func(cookie *http.Cookie, body string) productResponse {
		t.Helper()
		response := request(http.MethodPost, path, body, cookie, true, http.StatusCreated)
		assert.NotContains(t, response.Body.String(), `"user_id"`)
		var product productResponse
		require.NoError(t, json.Unmarshal(response.Body.Bytes(), &product))
		assert.NoError(t, uuid.Validate(product.ID))
		assert.Equal(t, "pending", product.StockControlState)
		return product
	}

	const fertilizer = `{"name":"  Adubo orgânico  ","category":"fertilizante","default_unit":" kg ","notes":" Aplicação foliar "}`
	request(http.MethodGet, path, "", nil, false, http.StatusUnauthorized)
	request(http.MethodPost, path, fertilizer, nil, true, http.StatusUnauthorized)
	first := login(logins[0])
	second := login(logins[1])
	request(http.MethodPost, path, fertilizer, first, false, http.StatusForbidden)
	request(http.MethodPost, path, `{"name":"Adubo","category":"fertilizante","default_unit":"kg","user_id":"outro"}`, first, true, http.StatusBadRequest)

	pesticide := create(first, `{"name":"Defensivo de teste","category":"defensivo","default_unit":"L"}`)
	product := create(first, fertilizer)
	assert.Equal(t, "Adubo orgânico", product.Name)
	assert.Equal(t, CategoryFertilizer, product.Category)
	assert.Equal(t, "kg", product.DefaultUnit)
	assert.Equal(t, "Aplicação foliar", product.Notes)

	empty := request(http.MethodGet, path, "", second, false, http.StatusOK)
	assert.JSONEq(t, "[]", empty.Body.String())
	otherProduct := create(second, `{"name":"Outro adubo","category":"fertilizante","default_unit":"g"}`)
	for _, tt := range []struct {
		cookie   *http.Cookie
		expected []productResponse
	}{
		{first, []productResponse{product, pesticide}},
		{second, []productResponse{otherProduct}},
	} {
		response := request(http.MethodGet, path, "", tt.cookie, false, http.StatusOK)
		var products []productResponse
		require.NoError(t, json.Unmarshal(response.Body.Bytes(), &products))
		assert.Equal(t, tt.expected, products)
	}

	// O cadastro pendente preserva a ausência de um saldo de abertura.
	var movements int
	require.NoError(t, pool.QueryRow(ctx,
		"SELECT count(*) FROM stock_movements WHERE product_id = $1",
		product.ID,
	).Scan(&movements))
	assert.Zero(t, movements)

	const purchasePath = "/input-purchases"
	body := `{"product_id":"` + product.ID + `","purchased_at":"2026-11-20","quantity":"1.25","unit_cost_cents":50}`
	request(http.MethodPost, purchasePath, body, nil, true, http.StatusUnauthorized)
	request(http.MethodPost, purchasePath, body, first, false, http.StatusForbidden)
	request(http.MethodPost, purchasePath, body, second, true, http.StatusNotFound)
	request(http.MethodPost, purchasePath, strings.Replace(body, "1.25", "1.0000001", 1), first, true, http.StatusBadRequest)
	request(http.MethodPost, purchasePath, strings.Replace(body, "2026-11-20", "2026-11-31", 1), first, true, http.StatusBadRequest)
	request(http.MethodPost, purchasePath, strings.Replace(body, "cents\":50", "cents\":0", 1), first, true, http.StatusBadRequest)
	request(http.MethodPost, purchasePath, strings.TrimSuffix(body, "}")+`,"request_key":"teste"}`, first, true, http.StatusBadRequest)

	var firstPurchase, secondPurchase purchaseResponse
	response := request(http.MethodPost, purchasePath, body, first, true, http.StatusCreated)
	require.NoError(t, json.Unmarshal(response.Body.Bytes(), &firstPurchase))
	assert.Equal(t, "1.250000", firstPurchase.Quantity)
	assert.Equal(t, "kg", firstPurchase.Unit)
	assert.EqualValues(t, 63, firstPurchase.AmountCents)
	assert.Equal(t, "2026-11-20", firstPurchase.PaidAt)
	response = request(http.MethodPost, purchasePath, body, first, true, http.StatusCreated)
	require.NoError(t, json.Unmarshal(response.Body.Bytes(), &secondPurchase))
	assert.NotEqual(t, firstPurchase.ID, secondPurchase.ID)

	// A soma do estoque sozinha não detecta dois pagamentos associados à mesma compra.
	for _, id := range []string{firstPurchase.ID, secondPurchase.ID} {
		var linked int
		require.NoError(t, pool.QueryRow(ctx, `
			SELECT count(*)
			FROM purchase_items i
			JOIN stock_movements m ON m.purchase_item_id = i.id
			JOIN input_purchase_payments p ON p.purchase_id = i.purchase_id
			WHERE i.purchase_id = $1 AND i.product_id = $2
		`, id, product.ID).Scan(&linked))
		assert.Equal(t, 1, linked)
	}

	var stock, state string
	require.NoError(t, pool.QueryRow(ctx, `
		SELECT count(s.id), sum(s.quantity)::text, p.stock_control_state
		FROM input_products p JOIN stock_movements s ON p.id = s.product_id
		WHERE p.id = $1 AND s.source_type = 'purchase'
		GROUP BY p.id
	`, product.ID).Scan(&movements, &stock, &state))
	assert.Equal(t, 2, movements)
	assert.Equal(t, "2.500000", stock)
	assert.Equal(t, "pending", state)

	var owner string
	require.NoError(t, pool.QueryRow(ctx,
		"SELECT user_id::text FROM input_products WHERE id = $1", product.ID,
	).Scan(&owner))
	// Recupera o custo do envelope persistido e confirma que ele depende da linha.
	var itemID, unit string
	var boughtOn time.Time
	var cost protectedAmount
	require.NoError(t, pool.QueryRow(ctx, `
		SELECT i.id::text, i.unit, p.purchased_at, i.unit_cost_ciphertext,
			i.unit_cost_nonce, i.unit_cost_key_version
		FROM purchase_items i JOIN input_purchases p ON p.id = i.purchase_id
		WHERE i.purchase_id = $1
	`, firstPurchase.ID).Scan(&itemID, &unit, &boughtOn, &cost.Ciphertext, &cost.Nonce, &cost.KeyVersion))
	qty, ok := ParseQuantity(firstPurchase.Quantity)
	require.True(t, ok)
	aad := purchaseUnitCostContext(owner, firstPurchase.ID, itemID, product.ID, boughtOn, qty, unit)
	cents, err := cipher.Decrypt(aad, cost)
	require.NoError(t, err)
	assert.EqualValues(t, 50, cents)
	aad.RecordID = uuid.NewString()
	_, err = cipher.Decrypt(aad, cost)
	assert.ErrorIs(t, err, financialcipher.ErrInvalidProtected)

	// Forçar uma falha no último INSERT prova que a compra e o estoque também voltam atrás.
	invalid := protectedPurchase{
		ID: uuid.NewString(), ItemID: uuid.NewString(), PaymentID: uuid.NewString(),
		UserID: owner, ProductID: product.ID, PurchasedAt: time.Date(2026, 11, 20, 0, 0, 0, 0, time.UTC),
		Quantity: quantityScale, Unit: "kg",
		UnitCost: protectedAmount{Ciphertext: []byte{1}, Nonce: []byte{1}, KeyVersion: "v1"},
	}
	require.Error(t, purchaseRepo.create(ctx, invalid))
	var present bool
	require.NoError(t, pool.QueryRow(ctx, `
		SELECT EXISTS (SELECT FROM input_purchases WHERE id = $1)
			OR EXISTS (SELECT FROM purchase_items WHERE id = $2)
			OR EXISTS (SELECT FROM stock_movements WHERE purchase_item_id = $2)
	`, invalid.ID, invalid.ItemID).Scan(&present))
	assert.False(t, present)

	// O saldo de abertura é somado às duas compras já registradas para o insumo.
	openingPath := path + "/" + product.ID + "/opening-stock"
	const opening = `{"opened_at":"2026-11-01","quantity":"10"}`
	request(http.MethodPatch, openingPath, opening, nil, true, http.StatusUnauthorized)
	request(http.MethodPatch, openingPath, opening, first, false, http.StatusForbidden)
	request(http.MethodPatch, openingPath, opening, second, true, http.StatusNotFound)
	response = request(http.MethodPatch, openingPath, opening, first, true, http.StatusNoContent)
	assert.Empty(t, response.Body.String())
	request(http.MethodPatch, openingPath, opening, first, true, http.StatusConflict)

	const emptyOpening = `{"opened_at":"2026-11-01","quantity":"0"}`
	request(http.MethodPatch, path+"/"+pesticide.ID+"/opening-stock", emptyOpening, first, true, http.StatusNoContent)

	response = request(http.MethodGet, path, "", first, false, http.StatusOK)
	var products []productResponse
	require.NoError(t, json.Unmarshal(response.Body.Bytes(), &products))
	require.Len(t, products, 2)
	for i, want := range []struct {
		id      string
		balance string
	}{
		{product.ID, "12.500000"},
		{pesticide.ID, "0.000000"},
	} {
		assert.Equal(t, want.id, products[i].ID)
		assert.Equal(t, "tracked", products[i].StockControlState)
		require.NotNil(t, products[i].StockBalance)
		assert.Equal(t, want.balance, *products[i].StockBalance)
	}
	require.NoError(t, pool.QueryRow(ctx, `
		SELECT count(*) FROM stock_movements
		WHERE product_id = $1 AND source_type = 'opening' AND quantity = 10
		  AND unit = 'kg' AND movement_date = '2026-11-01'
	`, product.ID).Scan(&movements))
	assert.Equal(t, 1, movements)
	require.NoError(t, pool.QueryRow(ctx, `
		SELECT count(*) FROM stock_movements WHERE product_id = $1
	`, pesticide.ID).Scan(&movements))
	assert.Zero(t, movements)

	adjustmentPath := path + "/" + product.ID + "/stock-adjustments"
	// A contagem é anterior às compras. Ela corrige a abertura de 10 para 9,5,
	// preservando as entradas de 2,5 que ocorreram depois.
	const count = `{"counted_at":"2026-11-19","quantity":"9.5","reason":" Contagem física "}`
	request(http.MethodPost, adjustmentPath, count, nil, true, http.StatusUnauthorized)
	request(http.MethodPost, adjustmentPath, count, second, true, http.StatusNotFound)
	request(http.MethodPost, path+"/"+otherProduct.ID+"/stock-adjustments", count, second, true, http.StatusConflict)
	request(http.MethodPost, adjustmentPath, `{"counted_at":"2026-11-19","quantity":"9.5","reason":" "}`, first, true, http.StatusBadRequest)
	response = request(http.MethodPost, adjustmentPath, count, first, true, http.StatusCreated)
	assert.JSONEq(t, `{"adjustment":"-0.500000"}`, response.Body.String())
	request(http.MethodPost, adjustmentPath, count, first, true, http.StatusConflict)

	require.NoError(t, pool.QueryRow(ctx, `
		SELECT count(*) FROM stock_movements
		WHERE product_id = $1 AND source_type = 'adjustment' AND quantity = -0.5
		  AND movement_date = '2026-11-19' AND unit = 'kg' AND notes = 'Contagem física'
	`, product.ID).Scan(&movements))
	assert.Equal(t, 1, movements)
	response = request(http.MethodGet, path, "", first, false, http.StatusOK)
	require.NoError(t, json.Unmarshal(response.Body.Bytes(), &products))
	require.NotNil(t, products[0].StockBalance)
	assert.Equal(t, "12.000000", *products[0].StockBalance)
}
