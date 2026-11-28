// Define a compra à vista e os dados cifrados usados na persistência.
package insumos

import (
	"errors"
	"fmt"
	"math/big"
	"time"

	"github.com/lucalopezz/agrofin/apps/api/internal/financialcipher"
)

var (
	errProductNotFound = errors.New("insumos: produto não encontrado")
	errPurchaseTotal   = errors.New("insumos: total da compra fora do intervalo")
)

const (
	quantityScale    = 1_000_000
	maxPurchaseCents = 1<<53 - 1 // Limite exato em JSON para o frontend.
)

type purchaseInput struct {
	ProductID     string
	PurchasedAt   time.Time
	Quantity      quantity
	UnitCostCents int64
	SupplierName  string
	Notes         string
}

type purchase struct {
	purchaseInput
	ID          string
	Unit        string
	AmountCents int64
}

type purchasePurpose struct{}
type PurchaseCipher = financialcipher.Cipher[purchasePurpose]
type protectedAmount = financialcipher.Amount[purchasePurpose]

type protectedPurchase struct {
	ID           string
	ItemID       string
	PaymentID    string
	UserID       string
	ProductID    string
	PurchasedAt  time.Time
	Quantity     quantity
	Unit         string
	SupplierName string
	Notes        string
	UnitCost     protectedAmount
	Payment      protectedAmount
}

// quantity guarda milionésimos da unidade para representar NUMERIC(18,6) exatamente.
type quantity int64

func (q quantity) String() string {
	return fmt.Sprintf("%d.%06d", q/quantityScale, q%quantityScale)
}

func purchaseTotal(q quantity, unitCostCents int64) (int64, error) {
	// O produto intermediário pode exceder int64. Dividir só depois de somar
	// meia unidade de escala arredonda o valor positivo ao centavo mais próximo.
	total := new(big.Int).Mul(big.NewInt(int64(q)), big.NewInt(unitCostCents))
	total.Add(total, big.NewInt(quantityScale/2))
	total.Quo(total, big.NewInt(quantityScale))
	if !total.IsInt64() || total.Sign() <= 0 || total.Int64() > maxPurchaseCents {
		return 0, errPurchaseTotal
	}
	return total.Int64(), nil
}
