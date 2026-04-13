import { config } from '../config.js';
import * as aleoGateway from './aleoGateway.js';
import * as atribiumGateway from './atribiumGateway.js';

const gateways = {
  aleo: aleoGateway,
  atribium: atribiumGateway,
};

export function getPaymentGateway() {
  return gateways[config.blockchain] || atribiumGateway;
}
