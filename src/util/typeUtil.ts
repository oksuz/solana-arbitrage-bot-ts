import { PublicKey } from '@solana/web3.js';
import * as _ from 'lodash';

function getNumber(raw: string | null | undefined | number) {
  if (raw == null) {
    return 0;
  }

  const intNm = parseInt(`${raw}`, 10);
  if (Number.isNaN(intNm) || !Number.isFinite(intNm) || intNm < 0) {
    return 0;
  }

  return intNm;
}

function getFloat(raw: string | null | undefined | number) {
  if (raw == null) {
    return 0;
  }

  const floatNum = parseFloat(`${raw}`);
  if (Number.isNaN(floatNum) || !Number.isFinite(floatNum) || floatNum < 0) {
    return 0;
  }

  return floatNum;
}

function bool(val: null | string | boolean): boolean {
  if (val === false || val === true) {
    return val;
  }

  const strVal = String(val).toLowerCase();

  return strVal === 'true';
}

const getPubKey = (key: string | PublicKey): PublicKey => {
  return _.isString(key) ? new PublicKey(key) : key;
};

const checkNaNOrException = (value: any, msg: string) => {
  if (Number.isNaN(value)) {
    throw new Error(msg);
  }
};

export { getNumber, getFloat, bool, getPubKey, checkNaNOrException };
