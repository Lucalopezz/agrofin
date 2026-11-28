// Verifica a precisão da quantidade e o arredondamento da compra em centavos.
package insumos

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPurchaseTotal(t *testing.T) {
	qty, valid := parseQuantity("1.25")
	require.True(t, valid)
	cents, err := purchaseTotal(qty, 50)
	require.NoError(t, err)
	assert.EqualValues(t, 63, cents)

	minimum, valid := parseQuantity("0.000001")
	require.True(t, valid)
	_, err = purchaseTotal(minimum, 1)
	assert.ErrorIs(t, err, errPurchaseTotal)

	maximum, valid := parseQuantity("999999999999.999999")
	require.True(t, valid)
	assert.Equal(t, "999999999999.999999", maximum.String())
	_, err = purchaseTotal(maximum, maxPurchaseCents)
	assert.ErrorIs(t, err, errPurchaseTotal)

	for _, malformed := range []string{"0", "-1", "1,25", "1.0000001", "1000000000000"} {
		_, valid := parseQuantity(malformed)
		assert.False(t, valid, malformed)
	}
}
