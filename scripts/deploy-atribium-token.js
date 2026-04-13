import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import solc from 'solc';
import { ContractFactory, JsonRpcProvider, Wallet, formatUnits, parseUnits } from 'ethers';

const projectRoot = process.cwd();

for (const envPath of ['.env.local', 'backend/.env', 'backend/.env.local']) {
  const resolved = path.join(projectRoot, envPath);
  if (fs.existsSync(resolved)) {
    dotenv.config({ path: resolved, override: true });
  }
}

const privateKey = process.env.PRIVATE_KEY || process.env.WALLET_PRIVATE_KEY || '';
const rpcUrl = process.env.ATRIBIUM_RPC_URL || process.env.BLOCKCHAIN_API_URL || 'https://sepolia-rollup.arbitrum.io/rpc';
const tokenName = process.env.PPV_TOKEN_NAME || 'PayPerView Token';
const tokenSymbol = process.env.PPV_TOKEN_SYMBOL || 'PPV';
const tokenDecimals = Number(process.env.PPV_TOKEN_DECIMALS || process.env.PAYMENT_ASSET_DECIMALS || 18);
const initialSupply = process.env.PPV_TOKEN_INITIAL_SUPPLY || '1000000';

if (!privateKey) {
  throw new Error('Missing PRIVATE_KEY or WALLET_PRIVATE_KEY in .env.local or backend env files.');
}

if (!Number.isInteger(tokenDecimals) || tokenDecimals < 0 || tokenDecimals > 18) {
  throw new Error(`Invalid PPV token decimals: ${tokenDecimals}`);
}

const provider = new JsonRpcProvider(rpcUrl);
const wallet = new Wallet(privateKey, provider);

const { abi, bytecode } = compileContract();
const initialSupplyAtomic = parseUnits(initialSupply, tokenDecimals);
const factory = new ContractFactory(abi, bytecode, wallet);

console.log(`Deploying ${tokenName} (${tokenSymbol}) to ${rpcUrl}`);
console.log(`Deployer: ${wallet.address}`);
console.log(`Initial supply: ${formatUnits(initialSupplyAtomic, tokenDecimals)} ${tokenSymbol}`);

const contract = await factory.deploy(tokenName, tokenSymbol, tokenDecimals, initialSupplyAtomic, wallet.address);
console.log(`Deployment tx: ${contract.deploymentTransaction().hash}`);
await contract.waitForDeployment();

const deployedAddress = await contract.getAddress();
console.log(`Token deployed at: ${deployedAddress}`);

function compileContract() {
  const contractPath = path.join(projectRoot, 'contracts', 'PPVToken.sol');
  const source = fs.readFileSync(contractPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: {
      'contracts/PPVToken.sol': {
        content: source,
      },
    },
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      outputSelection: {
        '*': {
          '*': ['abi', 'evm.bytecode'],
        },
      },
    },
  };

  const output = JSON.parse(
    solc.compile(JSON.stringify(input), {
      import: resolveImport,
    }),
  );

  const errors = output.errors || [];
  const fatalErrors = errors.filter((entry) => entry.severity === 'error');
  if (fatalErrors.length > 0) {
    throw new Error(fatalErrors.map((entry) => entry.formattedMessage).join('\n\n'));
  }

  const compiled = output.contracts?.['contracts/PPVToken.sol']?.PPVToken;
  if (!compiled?.evm?.bytecode?.object) {
    throw new Error('Unable to compile PPVToken contract.');
  }

  return {
    abi: compiled.abi,
    bytecode: `0x${compiled.evm.bytecode.object}`,
  };
}

function resolveImport(importPath) {
  const localPaths = [
    path.join(projectRoot, importPath),
    path.join(projectRoot, 'node_modules', importPath),
  ];

  for (const candidate of localPaths) {
    if (fs.existsSync(candidate)) {
      return {
        contents: fs.readFileSync(candidate, 'utf8'),
      };
    }
  }

  return {
    error: `File not found: ${importPath}`,
  };
}
