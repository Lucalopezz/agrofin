// Compõe os serviços, registra as rotas protegidas e inicia o servidor HTTP da API.
package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/lucalopezz/agrofin/apps/api/internal/auth"
	"github.com/lucalopezz/agrofin/apps/api/internal/colheitas"
	"github.com/lucalopezz/agrofin/apps/api/internal/despesas"
	"github.com/lucalopezz/agrofin/apps/api/internal/diarias"
	"github.com/lucalopezz/agrofin/apps/api/internal/funcionarios"
	"github.com/lucalopezz/agrofin/apps/api/internal/health"
	"github.com/lucalopezz/agrofin/apps/api/internal/insumos"
	"github.com/lucalopezz/agrofin/apps/api/internal/pagamentos"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/postgres"
	"github.com/lucalopezz/agrofin/apps/api/internal/pulverizacoes"
	"github.com/lucalopezz/agrofin/apps/api/internal/vendas"
)

const defaultAPIPrefix = "/api/v1"

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	apiPrefix, err := apiPrefixFromEnv()
	if err != nil {
		return err
	}
	// A flag vem do ambiente para diferenciar HTTP local de HTTPS publicado; a
	// validação abaixo impede combinações que fariam o navegador ignorar o cookie.
	cookieSecure, err := strconv.ParseBool(strings.TrimSpace(os.Getenv("SESSION_COOKIE_SECURE")))
	if err != nil {
		return fmt.Errorf("SESSION_COOKIE_SECURE deve ser true ou false: %w", err)
	}
	publicOrigin := strings.TrimSpace(os.Getenv("PUBLIC_ORIGIN"))
	// A origem é uma allowlist única para o navegador. Não inferimos isso de
	// Host nem de X-Forwarded-* porque esses cabeçalhos dependem da borda confiável.
	if err := auth.ValidateSessionConfig(publicOrigin, cookieSecure); err != nil {
		return err
	}
	financialKeyring, err := financialKeyringFromEnv()
	if err != nil {
		return err
	}
	rateCipher, err := colheitas.NewRateCipherWithKeyring(financialKeyring)
	if err != nil {
		return err
	}
	dailyWorkCipher, err := diarias.NewCipher(financialKeyring)
	if err != nil {
		return err
	}
	paymentCipher, err := pagamentos.NewCipher(financialKeyring)
	if err != nil {
		return err
	}
	saleCipher, err := vendas.NewCipher(financialKeyring)
	if err != nil {
		return err
	}

	// Só inicia HTTP após confirmar o banco; o prazo limita a espera na inicialização.
	// Este contexto pertence à inicialização (ponto de entrada), não a uma
	// requisição. As requisições recebem seus próprios contextos via net/http.
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	pool, err := postgres.Open(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer pool.Close()

	// Os pacotes registram caminhos locais; somente este ponto aplica o prefixo público comum.
	apiMux := http.NewServeMux()
	health.RegisterRoutes(apiMux)

	// O main é o ponto de composição: constrói dependências concretas e as conecta.
	// HTTP, regras de domínio e SQL continuam nos pacotes de suas funcionalidades.
	repo := funcionarios.NewRepository(pool)
	service := funcionarios.NewService(repo)
	handler := funcionarios.NewHandler(service)

	// Uma única instância de Service compartilha o limite local de trabalho Argon2id;
	// as tentativas de login e sessões continuam compartilhadas no PostgreSQL.
	authRepo := auth.NewRepository(pool)
	authService := auth.NewService(authRepo)
	authHandler := auth.NewHandler(authService, auth.HandlerConfig{
		CookieSecure: cookieSecure,
	})
	sessionMiddleware := auth.NewMiddleware(authService, cookieSecure)
	// Os pacotes declaram caminhos sem prefixo público; aqui o mesmo middleware de
	// sessão é entregue às rotas privadas de auth, funcionários e tarifas.
	auth.RegisterRoutes(apiMux, authHandler, sessionMiddleware.RequireSession)
	funcionarios.RegisterRoutes(apiMux, handler, sessionMiddleware.RequireSession)

	inputService := insumos.NewService(insumos.NewRepository(pool))
	insumos.RegisterRoutes(apiMux, insumos.NewHandler(inputService), sessionMiddleware.RequireSession)

	pulverizacoes.RegisterRoutes(apiMux, pool, sessionMiddleware.RequireSession)

	purchaseCipher, err := insumos.NewPurchaseCipher(financialKeyring)
	if err != nil {
		return err
	}
	purchaseService := insumos.NewPurchaseService(insumos.NewPurchaseRepository(pool), purchaseCipher)
	insumos.RegisterPurchaseRoutes(apiMux, insumos.NewPurchaseHandler(purchaseService), sessionMiddleware.RequireSession)

	rateRepository := colheitas.NewRepository(pool)
	rateService := colheitas.NewService(rateRepository, rateCipher)
	harvestService := colheitas.NewHarvestService(rateRepository, rateCipher)
	rateHandler := colheitas.NewHandler(rateService, harvestService)
	colheitas.RegisterRoutes(apiMux, rateHandler, sessionMiddleware.RequireSession)

	saleRepository := vendas.NewRepository(pool)
	saleService := vendas.NewService(saleRepository, saleCipher)
	saleHandler := vendas.NewHandler(saleService)
	vendas.RegisterRoutes(apiMux, saleHandler, sessionMiddleware.RequireSession)

	expenseCipher, err := despesas.NewCipher(financialKeyring)
	if err != nil {
		return err
	}
	expenseService := despesas.NewService(despesas.NewRepository(pool), expenseCipher)
	despesas.RegisterRoutes(apiMux, despesas.NewHandler(expenseService), sessionMiddleware.RequireSession)

	dailyWorkRepository := diarias.NewRepository(pool)
	dailyWorkService := diarias.NewService(dailyWorkRepository, dailyWorkCipher)
	dailyWorkHandler := diarias.NewHandler(dailyWorkService)
	diarias.RegisterRoutes(apiMux, dailyWorkHandler, sessionMiddleware.RequireSession)

	// Um único PayrollService coordena a criação e o resumo, reutilizando as projeções
	// de colheitas e diárias sem transferir para ele a persistência desses domínios.
	paymentRepository := pagamentos.NewRepository(pool)
	payrollService := pagamentos.NewPayrollService(harvestService, dailyWorkService, paymentRepository, paymentCipher)
	harvestService.SetPaymentGuard(payrollService)
	payrollHandler := pagamentos.NewHandler(payrollService)
	pagamentos.RegisterRoutes(apiMux, payrollHandler, sessionMiddleware.RequireSession)

	if err := registerReports(apiMux, pool, reportCiphers{
		harvest: rateCipher, dailyWork: dailyWorkCipher, payments: paymentCipher,
		sales: saleCipher, expenses: expenseCipher, purchases: purchaseCipher,
	}, payrollService, saleService, dailyWorkService, sessionMiddleware.RequireSession); err != nil {
		return err
	}

	mux := http.NewServeMux()
	mux.Handle(apiPrefix+"/", http.StripPrefix(apiPrefix, apiMux))

	// A Vercel escolhe a porta do processo. O valor padrão atende ao proxy local e ao Compose.
	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8080"
	}

	log.Printf("api em http://localhost:%s%s", port, apiPrefix)
	server := &http.Server{
		Addr: ":" + port,
		// A proteção de origem fica fora do mux para cobrir toda escrita, inclusive
		// login e logout, antes que qualquer handler execute.
		Handler: auth.RequireSameOrigin(publicOrigin, mux),
		// Timeouts e limite de cabeçalhos reduzem o impacto de clientes que enviam
		// requisições lentamente ou tentam ocupar conexões sem concluir o HTTP.
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}
	return server.ListenAndServe()
}
