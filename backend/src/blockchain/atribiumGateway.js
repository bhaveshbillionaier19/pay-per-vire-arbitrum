import { getAddress, Interface, isAddress, JsonRpcProvider } from 'ethers';
import { config } from '../config.js';
import { markPaymentTransactionUsed } from '../accessStore.js';
import { getVideoById } from '../videos.js';
import { formatAtomicUnits, toAtomicUnits } from './shared.js';

const TX_HASH_PATTERN = /^0x[a-fA-F0-9]{64}$/;
const provider = new JsonRpcProvider(config.atribiumRpcUrl || config.blockchainApiUrl);
const erc20Interface = new Interface([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'function transfer(address to, uint256 amount) returns (bool)',
]);

function assertCondition(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function normalizeAddress(address) {
  return getAddress(String(address || '').trim());
}

export function getPaymentConfig() {
  const tokenAddress = config.atribiumTokenAddress || config.atribiumPaymentContractAddress;
  const isTokenMode = config.paymentMode === 'erc20';

  return {
    blockchain: config.blockchain,
    blockchainDisplayName: config.blockchainDisplayName,
    merchantAddress: config.merchantAddress,
    chainId: config.chainId,
    chainIdHex: config.chainIdHex,
    networkName: config.networkName,
    networkPath: config.networkPath,
    rpcUrl: config.atribiumRpcUrl || config.blockchainApiUrl,
    explorerTxBaseUrl: config.atribiumExplorerTxBaseUrl || config.explorerTxBaseUrl,
    paymentMode: config.paymentMode,
    paymentAssetName: config.paymentAssetName,
    paymentAssetSymbol: config.paymentAssetSymbol,
    paymentAssetDecimals: config.paymentAssetDecimals,
    tokenAddress,
    transferFeeAtomic: config.transferFeeAtomic,
    transferFeeDisplay: formatAtomicUnits(config.transferFeeAtomic, config.paymentAssetDecimals),
    verificationMode: isTokenMode ? 'erc20_transfer' : 'native_transfer',
    walletIntegrationStatus: 'configured',
    capabilities: {
      walletPayment: true,
      transactionVerification: true,
      autoDiscover: false,
    },
  };
}

export async function verifyPaymentTransaction({ transactionId, videoId, walletAddress }) {
  const video = getVideoById(videoId);
  const requiredAmountAtomic = video ? BigInt(toAtomicUnits(video.price, config.paymentAssetDecimals)) : 0n;
  const isTokenMode = config.paymentMode === 'erc20';
  const tokenAddress = config.atribiumTokenAddress || config.atribiumPaymentContractAddress;

  assertCondition(video, 'Unknown video.');
  assertCondition(config.merchantAddress, 'Merchant address is not configured on the backend.');
  assertCondition(TX_HASH_PATTERN.test(String(transactionId || '')), 'Transaction ID is invalid.');
  assertCondition(isAddress(String(walletAddress || '')), 'Wallet address is required.');
  assertCondition(isAddress(config.merchantAddress), 'Merchant address is invalid.');
  if (isTokenMode) {
    assertCondition(isAddress(tokenAddress), 'Token contract address is invalid or missing.');
  }

  const transaction = await provider.getTransaction(transactionId);
  const receipt = await provider.getTransactionReceipt(transactionId);

  assertCondition(transaction, 'Transaction was not found on the configured Atribium RPC.');
  assertCondition(receipt, 'Transaction receipt is not available yet. Wait a few seconds and verify again.');
  assertCondition(receipt.status === 1, 'Transaction failed on-chain.');
  assertCondition(transaction.to, 'Transaction recipient is missing.');

  const sender = normalizeAddress(transaction.from);
  const expectedWallet = normalizeAddress(walletAddress);
  const merchantAddress = normalizeAddress(config.merchantAddress);
  const normalizedTokenAddress = isTokenMode ? normalizeAddress(tokenAddress) : '';

  assertCondition(sender === expectedWallet, 'Transaction sender does not match the connected wallet.');

  if (isTokenMode) {
    assertCondition(transaction.to, 'Transaction target is missing.');
    const contractRecipient = normalizeAddress(transaction.to);
    assertCondition(contractRecipient === normalizedTokenAddress, 'Transaction did not target the configured token contract.');

    const transferLog = receipt.logs.find((log) => {
      if (!log?.topics?.length) {
        return false;
      }

      try {
        const parsed = erc20Interface.parseLog(log);
        return (
          parsed?.name === 'Transfer' &&
          normalizeAddress(parsed.args.from) === expectedWallet &&
          normalizeAddress(parsed.args.to) === merchantAddress &&
          normalizeAddress(log.address) === normalizedTokenAddress
        );
      } catch {
        return false;
      }
    });

    assertCondition(transferLog, 'No matching ERC-20 Transfer log was found for this payment.');
    const parsedTransfer = erc20Interface.parseLog(transferLog);
    assertCondition(parsedTransfer.args.value >= requiredAmountAtomic, `Payment amount is below the required price of ${video.price} ${config.paymentAssetName}.`);
  } else {
    const recipient = normalizeAddress(transaction.to);
    assertCondition(recipient === merchantAddress, 'Payment recipient does not match the merchant address.');
    assertCondition(transaction.value >= requiredAmountAtomic, `Payment amount is below the required price of ${video.price} ${config.paymentAssetName}.`);
  }

  const isFreshTransaction = markPaymentTransactionUsed(transactionId, {
    walletAddress: expectedWallet,
    videoId,
  });
  assertCondition(isFreshTransaction, 'This transaction has already been used to unlock content.');

  return {
    ok: true,
    video,
    verificationMode: isTokenMode ? 'erc20_transfer' : 'native_transfer',
    explorerUrl: `${(config.atribiumExplorerTxBaseUrl || config.explorerTxBaseUrl).replace(/\/$/, '')}/${transactionId}`,
  };
}

export async function discoverRecentPayment() {
  return null;
}
