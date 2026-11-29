// Coordena o cadastro, a consulta e as movimentações manuais de estoque.
package insumos

import (
	"context"
	"errors"
	"time"
)

var errOpeningStockAlreadySet = errors.New("insumos: saldo inicial já definido")

type productRepository interface {
	Create(ctx context.Context, product Product) (Product, error)
	List(ctx context.Context, userID string) ([]Product, error)
	SetOpeningStock(ctx context.Context, userID string, input openingStockInput) error
	adjustStock(ctx context.Context, userID string, input stockAdjustmentInput) (string, error)
}

type Service struct {
	repo productRepository
}

func NewService(repo productRepository) *Service {
	return &Service{repo: repo}
}

type CreateInput struct {
	Name        string
	Category    Category
	DefaultUnit string
	Notes       string
}

// openingStockInput é a entrada de domínio já validada. A conta autenticada
// é passada separadamente e a unidade vem do cadastro do produto.
type openingStockInput struct {
	ProductID string
	OpenedAt  time.Time
	Quantity  Quantity
}

func (s *Service) Create(ctx context.Context, userID string, input CreateInput) (Product, error) {
	product := Product{
		UserID:      userID,
		Name:        input.Name,
		Category:    input.Category,
		DefaultUnit: input.DefaultUnit,
		Notes:       input.Notes,
		// Sem saldo inicial conferido, o cadastro começa pendente.
		StockControlState: stockPending,
	}
	return s.repo.Create(ctx, product)
}

func (s *Service) List(ctx context.Context, userID string) ([]Product, error) {
	return s.repo.List(ctx, userID)
}

// setOpeningStock encaminha a entrada validada ao repositório, que verifica
// a conta e o estado atual do insumo no mesmo comando que define a abertura.
func (s *Service) setOpeningStock(ctx context.Context, userID string, input openingStockInput) error {
	return s.repo.SetOpeningStock(ctx, userID, input)
}

func (s *Service) adjustStock(ctx context.Context, userID string, input stockAdjustmentInput) (string, error) {
	return s.repo.adjustStock(ctx, userID, input)
}
