export type NumberLike = number | string | bigint;

export const isValidBigInt = (value: NumberLike | undefined | null): value is NumberLike => {
  if (value === undefined || value === null) {
    return false;
  }

  try {
    BigInt(value);
    return true;
  } catch (error) {
    return false;
  }
};

export const timeDecimals = (number: string | number, decimals: number) => {
  const numStr = typeof number === 'number' ? number.toString() : number;
  const [intPart, fracPart = ''] = numStr.split('.');
  const paddedFrac = (fracPart + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(intPart + paddedFrac);
};

export const timeBigInt = (bigintValue: bigint, multiplier: string | number) => {
  const multiplierStr = typeof multiplier === 'number' ? multiplier.toString() : multiplier;

  // Parse the multiplier to separate integer and decimal parts
  const [intPart, fracPart = ''] = multiplierStr.split('.');

  // If no decimal part, simple multiplication
  if (!fracPart) {
    return bigintValue * BigInt(intPart);
  }

  // Calculate with decimal precision
  const decimalPlaces = fracPart.length;
  const scaleFactor = BigInt(10 ** decimalPlaces);

  // Convert multiplier to scaled integer
  const scaledMultiplier = BigInt(intPart + fracPart);

  return (bigintValue * scaledMultiplier) / scaleFactor;
};

export const divideBigIntToFloat = (dividend: bigint, divisor: bigint, precision: number) => {
  if (divisor === BigInt(0)) {
    throw new Error('Division by zero');
  }

  // Handle negative numbers
  const isNegative = dividend < BigInt(0) !== divisor < BigInt(0);
  const absDividend = dividend < BigInt(0) ? -dividend : dividend;
  const absDivisor = divisor < BigInt(0) ? -divisor : divisor;

  // Scale up the dividend for decimal precision
  const scaleFactor = BigInt(10 ** precision);
  const scaledDividend = absDividend * scaleFactor;

  const result = scaledDividend / absDivisor;

  // Convert to string with decimal point
  const resultStr = result.toString();
  const intPart = resultStr.slice(0, -precision) || '0';
  const fracPart = resultStr.slice(-precision).padStart(precision, '0');

  // Remove trailing zeros from fractional part
  const trimmedFracPart = fracPart.replace(/0+$/, '');

  if (trimmedFracPart === '') {
    return isNegative ? `-${intPart}` : intPart;
  }

  const finalResult = `${intPart}.${trimmedFracPart}`;
  return isNegative ? `-${finalResult}` : finalResult;
};
