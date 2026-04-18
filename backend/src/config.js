import dotenv from 'dotenv';
import { Wallet } from 'ethers';
import { fileURLToPath } from 'node:url';

for (const envPath of ['../../.env.local', '../.env', '../.env.local']) {
  dotenv.config({
    path: fileURLToPath(new URL(envPath, import.meta.url)),
    override: true,
  });
}

function normalizeBlockchainName(value) {
  const normalized = String(value || 'arbitrum').trim().toLowerCase();
  return normalized === 'atribium' ? 'arbitrum' : normalized;
}

function normalizeLegacyBranding(value, fallback = '') {
  return String(value || fallback)
    .trim()
    .replace(/\batribium\b/gi, 'Arbitrum');
}

function titleCase(value) {
  return String(value || '')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function parseOrigins(value) {
  return String(value || '')
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const blockchain = normalizeBlockchainName(process.env.BLOCKCHAIN);
const defaultDisplayName = blockchain === 'aleo' ? 'Aleo' : blockchain === 'arbitrum' ? 'Arbitrum' : titleCase(blockchain);
const defaultPaymentAssetName = blockchain === 'aleo' ? 'Aleo credit' : blockchain === 'arbitrum' ? 'ETH' : 'network token';
const defaultPaymentAssetSymbol = blockchain === 'aleo' ? 'ALEO' : blockchain === 'arbitrum' ? 'ETH' : 'TOKEN';
const defaultPaymentAssetDecimals = blockchain === 'aleo' ? 6 : 18;
const defaultTransferFeeAtomic = blockchain === 'aleo' ? '100000' : '0';
const defaultNetworkName = blockchain === 'arbitrum' ? 'Arbitrum Sepolia' : blockchain === 'aleo' ? 'Aleo Testnet' : titleCase(blockchain);
const defaultChainId = blockchain === 'arbitrum' ? '421614' : 'testnetbeta';
const defaultNetworkPath = blockchain === 'arbitrum' ? 'arbitrum-sepolia' : 'testnet';
const defaultRpcUrl = blockchain === 'arbitrum' ? 'https://sepolia-rollup.arbitrum.io/rpc' : 'https://api.explorer.provable.com/v2';
const defaultExplorerTxBaseUrl =
  blockchain === 'arbitrum' ? 'https://sepolia.arbiscan.io/tx' : 'https://testnet.explorer.provable.com/transaction';
const privateKey = process.env.PRIVATE_KEY || process.env.WALLET_PRIVATE_KEY || '';

function deriveMerchantAddress() {
  if (!privateKey || blockchain !== 'arbitrum') {
    return '';
  }

  try {
    return new Wallet(privateKey).address;
  } catch {
    return '';
  }
}

const derivedMerchantAddress = deriveMerchantAddress();

export const config = {
  port: Number(process.env.PORT || 4000),
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  frontendOrigins: parseOrigins(process.env.FRONTEND_ORIGIN || 'http://localhost:5173'),
  jwtSecret: process.env.JWT_SECRET || 'development-secret-change-me',
  tokenTtlSeconds: Number(process.env.TOKEN_TTL_SECONDS || 300),
  blockchain,
  blockchainDisplayName: normalizeLegacyBranding(process.env.BLOCKCHAIN_DISPLAY_NAME, defaultDisplayName),
  networkName: normalizeLegacyBranding(process.env.NETWORK_NAME, defaultNetworkName),
  blockchainApiUrl:
    process.env.BLOCKCHAIN_API_URL || process.env.ARBITRUM_RPC_URL || process.env.ATRIBIUM_RPC_URL || process.env.ALEO_API_URL || defaultRpcUrl,
  networkPath: process.env.NETWORK_PATH || process.env.ALEO_NETWORK_PATH || defaultNetworkPath,
  chainId: process.env.CHAIN_ID || process.env.ALEO_CHAIN_ID || defaultChainId,
  explorerTxBaseUrl:
    process.env.EXPLORER_TX_BASE_URL ||
    process.env.ARBITRUM_EXPLORER_TX_BASE_URL ||
    process.env.ATRIBIUM_EXPLORER_TX_BASE_URL ||
    process.env.ALEO_EXPLORER_TX_BASE_URL ||
    defaultExplorerTxBaseUrl,
  paymentAssetName: process.env.PAYMENT_ASSET_NAME || defaultPaymentAssetName,
  paymentAssetSymbol: process.env.PAYMENT_ASSET_SYMBOL || defaultPaymentAssetSymbol,
  paymentAssetDecimals: Number(process.env.PAYMENT_ASSET_DECIMALS || defaultPaymentAssetDecimals),
  paymentMode: process.env.PAYMENT_MODE || (blockchain === 'arbitrum' ? 'native' : 'native'),
  transferFeeAtomic: String(process.env.TRANSFER_FEE_ATOMIC || (blockchain === 'aleo' ? process.env.ALEO_TRANSFER_FEE_MICROCREDITS : '') || defaultTransferFeeAtomic),
  aleoProgramId: process.env.ALEO_PROGRAM_ID || 'ppv_access.aleo',
  aleoApiUrl: process.env.ALEO_API_URL || process.env.BLOCKCHAIN_API_URL || 'https://api.explorer.provable.com/v2',
  aleoNetworkPath: process.env.ALEO_NETWORK_PATH || process.env.NETWORK_PATH || 'testnet',
  aleoChainId: process.env.ALEO_CHAIN_ID || process.env.CHAIN_ID || 'testnetbeta',
  aleoExplorerTxBaseUrl:
    process.env.ALEO_EXPLORER_TX_BASE_URL || process.env.EXPLORER_TX_BASE_URL || 'https://testnet.explorer.provable.com/transaction',
  merchantAddress: process.env.MERCHANT_ADDRESS || process.env.WALLET_ADDRESS || derivedMerchantAddress,
  aleoFunctionName: 'pay_and_verify',
  privateKey,
  chainIdHex:
    process.env.CHAIN_ID_HEX ||
    (String(process.env.CHAIN_ID || defaultChainId).startsWith('0x')
      ? String(process.env.CHAIN_ID || defaultChainId)
      : `0x${Number(process.env.CHAIN_ID || defaultChainId).toString(16)}`),
  arbitrumRpcUrl: process.env.ARBITRUM_RPC_URL || process.env.ATRIBIUM_RPC_URL || process.env.BLOCKCHAIN_API_URL || defaultRpcUrl,
  arbitrumExplorerTxBaseUrl:
    process.env.ARBITRUM_EXPLORER_TX_BASE_URL || process.env.ATRIBIUM_EXPLORER_TX_BASE_URL || process.env.EXPLORER_TX_BASE_URL || defaultExplorerTxBaseUrl,
  arbitrumWalletAdapterPackage: process.env.ARBITRUM_WALLET_ADAPTER_PACKAGE || process.env.ATRIBIUM_WALLET_ADAPTER_PACKAGE || '',
  arbitrumPaymentContractAddress:
    process.env.ARBITRUM_PAYMENT_CONTRACT_ADDRESS || process.env.ATRIBIUM_PAYMENT_CONTRACT_ADDRESS || '',
  arbitrumTokenAddress: process.env.ARBITRUM_TOKEN_ADDRESS || process.env.ATRIBIUM_TOKEN_ADDRESS || '',
};
