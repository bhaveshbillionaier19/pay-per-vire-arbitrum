export function formatAtomicUnits(value, decimals) {
  const safeDecimals = Math.max(0, Number(decimals) || 0);
  const stringValue = String(value ?? '0').trim();

  if (!/^\d+$/.test(stringValue)) {
    return '0';
  }

  if (safeDecimals === 0) {
    return stringValue;
  }

  const padded = stringValue.padStart(safeDecimals + 1, '0');
  const wholePart = padded.slice(0, -safeDecimals);
  const fractionalPart = padded.slice(-safeDecimals).replace(/0+$/, '');

  return fractionalPart ? `${wholePart}.${fractionalPart}` : wholePart;
}

export function toAtomicUnits(value, decimals) {
  const safeDecimals = Math.max(0, Number(decimals) || 0);
  const normalized = String(value ?? '0').trim();

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error(`Invalid decimal amount: ${value}`);
  }

  const [wholePart, fractionalPart = ''] = normalized.split('.');
  const safeFraction = `${fractionalPart}${'0'.repeat(safeDecimals)}`.slice(0, safeDecimals);

  return `${BigInt(wholePart || '0') * 10n ** BigInt(safeDecimals) + BigInt(safeFraction || '0')}`;
}
