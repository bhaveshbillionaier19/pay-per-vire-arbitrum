import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Contract, JsonRpcProvider, Wallet, formatUnits, parseUnits } from 'ethers';

const projectRoot = process.cwd();

for (const envPath of ['.env.local', 'backend/.env', 'backend/.env.local']) {
  const resolved = path.join(projectRoot, envPath);
  if (fs.existsSync(resolved)) {
    dotenv.config({ path: resolved, override: true });
  }
}

const [, , recipient, amount] = process.argv;
const privateKey = process.env.PRIVATE_KEY || process.env.WALLET_PRIVATE_KEY || '';
const rpcUrl = process.env.ARBITRUM_RPC_URL || process.env.BLOCKCHAIN_API_URL || 'https://sepolia-rollup.arbitrum.io/rpc';
const tokenAddress = process.env.ARBITRUM_TOKEN_ADDRESS || process.env.ARBITRUM_PAYMENT_CONTRACT_ADDRESS || '';
const tokenDecimals = Number(process.env.PAYMENT_ASSET_DECIMALS || process.env.PPV_TOKEN_DECIMALS || 18);

if (!privateKey) {
  throw new Error('Missing PRIVATE_KEY or WALLET_PRIVATE_KEY in .env.local or backend env files.');
}

if (!tokenAddress) {
  throw new Error('Missing ARBITRUM_TOKEN_ADDRESS in backend/.env.');
}

if (!recipient || !amount) {
  throw new Error('Usage: node scripts/mint-arbitrum-token.js <recipientAddress> <amount>');
}

const provider = new JsonRpcProvider(rpcUrl);
const wallet = new Wallet(privateKey, provider);
const contract = new Contract(
  tokenAddress,
  ['function mint(address to, uint256 amount) external', 'function symbol() view returns (string)'],
  wallet,
);

const amountAtomic = parseUnits(amount, tokenDecimals);
const symbol = await contract.symbol();
console.log(`Minting ${formatUnits(amountAtomic, tokenDecimals)} ${symbol} to ${recipient}`);
const transaction = await contract.mint(recipient, amountAtomic);
console.log(`Mint tx: ${transaction.hash}`);
await transaction.wait();
console.log('Mint complete.');
