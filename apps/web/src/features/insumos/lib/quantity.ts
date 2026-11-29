// Mantém a precisão decimal ao exibir saldos, inclusive diferenças negativas.
export function formatQuantity(value: string) {
  const [whole, fraction = ''] = value.split('.')
  const decimals = fraction.replace(/0+$/, '')
  return decimals ? `${whole},${decimals}` : whole
}
