import { config } from '../config.js';
import * as aleoGateway from './aleoGateway.js';
import * as arbitrumGateway from './arbitrumGateway.js';

const gateways = {
  aleo: aleoGateway,
  arbitrum: arbitrumGateway,
};

export function getPaymentGateway() {
  return gateways[config.blockchain] || arbitrumGateway;
}
