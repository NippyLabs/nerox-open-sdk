import { assert, describe, it } from 'vitest';
import {
  divideBigIntToFloat,
  isValidBigInt,
  timeBigInt,
  timeDecimals,
} from '../../web3/utils/index';

describe('BigInt utils test', () => {
  it('Should truncate BigInt', () => {
    assert.equal(isValidBigInt(1.23456), false);
    assert.equal(isValidBigInt('abcd'), false);
    assert.equal(isValidBigInt('2.789'), false);
    assert.equal(isValidBigInt('2'), true);
    assert.equal(isValidBigInt(undefined), false);
    assert.equal(isValidBigInt(null), false);
  });
  it('Should calculate correct with decimal', () => {
    const result1 = timeDecimals(0.123456, 7);
    assert.equal(result1, BigInt(1234560));

    const result2 = timeDecimals('0.123456', 7);
    assert.equal(result2, BigInt(1234560));

    const result3 = timeDecimals('0.123456789', 7);
    assert.equal(result3, BigInt(1234567));

    const result4 = timeDecimals('12926.979465592000000000', 18);
    assert.equal(result4, BigInt('12926979465592000000000'));

    const result5 = timeDecimals(12926.979465592, 18);
    assert.equal(result5, BigInt('12926979465592000000000'));
  });
  it('timeBigint test', () => {
    const result1 = timeBigInt(BigInt(450), 0.0005);
    assert.equal(result1, 0n);

    const result2 = timeBigInt(BigInt(450), 0.05);
    assert.equal(result2, BigInt(22));

    const result3 = timeBigInt(BigInt(450), 0.5);
    assert.equal(result3, BigInt(225));
  });

  it('divideBigIntToFloat test', () => {
    const result1 = divideBigIntToFloat(BigInt(1), BigInt(2), 2);
    assert.equal(result1, '0.5');

    const result2 = divideBigIntToFloat(100000n, BigInt(1e9), 9);
    assert.equal(result2, '0.0001');
  });
});
