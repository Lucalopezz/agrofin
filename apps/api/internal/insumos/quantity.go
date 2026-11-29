// Representa quantidades de insumos na mesma escala para compras e pulverizações.
package insumos

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

const quantityScale = 1_000_000

// Quantity guarda milionésimos da unidade para representar NUMERIC(18,6) exatamente.
type Quantity int64

func (q Quantity) String() string {
	return fmt.Sprintf("%d.%06d", q/quantityScale, q%quantityScale)
}

var decimalQuantity = regexp.MustCompile(`^[0-9]{1,12}(\.[0-9]{1,6})?$`)

// ParseQuantity lê um decimal estritamente positivo para compras e pulverizações.
func ParseQuantity(value string) (Quantity, bool) {
	quantity, ok := parseNonNegativeQuantity(value)
	return quantity, ok && quantity > 0
}

// parseNonNegativeQuantity converte um decimal em milionésimos da unidade e
// aceita zero para representar um insumo que começou com estoque vazio.
func parseNonNegativeQuantity(value string) (Quantity, bool) {
	// Limitar os dígitos antes de completar a escala evita arredondar
	// quantidades durante a conversão ou na coluna NUMERIC(18,6).
	if !decimalQuantity.MatchString(value) {
		return 0, false
	}
	whole, fractional, _ := strings.Cut(value, ".")
	fractional += strings.Repeat("0", 6-len(fractional))
	units, err := strconv.ParseInt(whole+fractional, 10, 64)
	return Quantity(units), err == nil
}
