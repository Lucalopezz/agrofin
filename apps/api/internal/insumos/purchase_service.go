// Calcula, cifra e registra compras à vista e recupera pagamentos para o caixa.
package insumos

import (
	"context"
	"time"

	"github.com/lucalopezz/agrofin/apps/api/internal/financialcipher"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/date"
	"github.com/lucalopezz/agrofin/apps/api/internal/platform/uuid"
)

type PurchaseService struct {
	repo   *PurchaseRepository
	cipher *PurchaseCipher
}

func NewPurchaseService(repo *PurchaseRepository, cipher *PurchaseCipher) *PurchaseService {
	return &PurchaseService{repo: repo, cipher: cipher}
}

func NewPurchaseCipher(keys *financialcipher.Keyring) (*PurchaseCipher, error) {
	return financialcipher.NewCipher[purchasePurpose](keys)
}

func (s *PurchaseService) create(ctx context.Context, userID string, input purchaseInput) (purchase, error) {
	unit, err := s.repo.productUnit(ctx, userID, input.ProductID)
	if err != nil {
		return purchase{}, err
	}
	total, err := purchaseTotal(input.Quantity, input.UnitCostCents)
	if err != nil {
		return purchase{}, err
	}

	// Os IDs precisam existir antes da cifra para vinculá-la à linha de origem.
	purchaseID, err := uuid.New()
	if err != nil {
		return purchase{}, err
	}
	itemID, err := uuid.New()
	if err != nil {
		return purchase{}, err
	}
	paymentID, err := uuid.New()
	if err != nil {
		return purchase{}, err
	}
	unitCost, err := s.cipher.Encrypt(
		purchaseUnitCostContext(userID, purchaseID, itemID, input.ProductID, input.PurchasedAt, input.Quantity, unit),
		input.UnitCostCents,
	)
	if err != nil {
		return purchase{}, err
	}
	payment, err := s.cipher.Encrypt(
		purchasePaymentContext(userID, purchaseID, paymentID, input.PurchasedAt),
		total,
	)
	if err != nil {
		return purchase{}, err
	}

	err = s.repo.create(ctx, protectedPurchase{
		ID:           purchaseID,
		ItemID:       itemID,
		PaymentID:    paymentID,
		UserID:       userID,
		ProductID:    input.ProductID,
		PurchasedAt:  input.PurchasedAt,
		Quantity:     input.Quantity,
		Unit:         unit,
		SupplierName: input.SupplierName,
		Notes:        input.Notes,
		UnitCost:     unitCost,
		Payment:      payment,
	})
	if err != nil {
		return purchase{}, err
	}
	return purchase{purchaseInput: input, ID: purchaseID, Unit: unit, AmountCents: total}, nil
}

func (s *PurchaseService) ListPaidAmounts(ctx context.Context, userID string, start, end time.Time) ([]int64, error) {
	payments, err := s.repo.listPaid(ctx, userID, start, end)
	if err != nil {
		return nil, err
	}
	amounts := make([]int64, 0, len(payments))
	for _, payment := range payments {
		amount, err := s.cipher.Decrypt(
			purchasePaymentContext(userID, payment.PurchaseID, payment.ID, payment.PaidDay),
			payment.Amount,
		)
		if err != nil {
			return nil, err
		}
		amounts = append(amounts, amount)
	}
	return amounts, nil
}

func purchasePaymentContext(userID, purchaseID, paymentID string, paidDay time.Time) financialcipher.Context[purchasePurpose] {
	return financialcipher.Context[purchasePurpose]{
		Purpose:    "agrofin.input-purchase.payment.v1",
		UserID:     userID,
		RecordID:   paymentID,
		Attributes: []string{purchaseID, paidDay.Format(date.Layout)},
	}
}

func purchaseUnitCostContext(
	userID, purchaseID, itemID, productID string, day time.Time, qty quantity, unit string,
) financialcipher.Context[purchasePurpose] {
	return financialcipher.Context[purchasePurpose]{
		Purpose:    "agrofin.input-purchase.unit-cost.v1",
		UserID:     userID,
		RecordID:   itemID,
		Attributes: []string{purchaseID, productID, day.Format(date.Layout), qty.String(), unit},
	}
}
