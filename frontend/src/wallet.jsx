import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { DecryptPermission, WalletAdapterNetwork } from '@demox-labs/aleo-wallet-adapter-base';
import { WalletProvider as AleoWalletProvider, useWallet as useAleoWallet } from '@demox-labs/aleo-wallet-adapter-react';
import { WalletModalProvider, WalletMultiButton } from '@demox-labs/aleo-wallet-adapter-reactui';
import { FoxWalletAdapter, LeoWalletAdapter, PuzzleWalletAdapter, SoterWalletAdapter } from 'aleo-adapters';
import { Interface } from 'ethers';
import '@demox-labs/aleo-wallet-adapter-reactui/dist/styles.css';
import { blockchainConfig } from './blockchainConfig';

const PaymentWalletContext = createContext({
  connected: false,
  walletAddress: '',
  walletName: '',
  canTransact: false,
  connectWallet: async () => {},
  async sendPayment() {
    throw new Error('Wallet integration is not available for the selected blockchain.');
  },
});

const ALEO_TX_ID_PATTERN = /at1[0-9a-z]+/i;
const erc20Interface = new Interface(['function transfer(address to, uint256 amount) returns (bool)']);

function normalizeWalletAddress(value) {
  if (!value) {
    return '';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value.to_string === 'function') {
    return value.to_string();
  }

  return String(value);
}

function extractAleoTransactionId(result) {
  if (!result) {
    return '';
  }

  if (typeof result === 'string') {
    return result.match(ALEO_TX_ID_PATTERN)?.[0] || '';
  }

  const serialized = JSON.stringify(result);
  return serialized.match(ALEO_TX_ID_PATTERN)?.[0] || '';
}

function toHexQuantity(value) {
  return `0x${BigInt(value).toString(16)}`;
}

function extractExplorerOrigin(explorerTxBaseUrl) {
  try {
    const url = new URL(explorerTxBaseUrl);
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

function StaticWalletProvider({ children, value }) {
  return <PaymentWalletContext.Provider value={value}>{children}</PaymentWalletContext.Provider>;
}

function AleoWalletBridge({ children }) {
  const { connected, publicKey, requestTransaction, wallet } = useAleoWallet();
  const walletAddress = useMemo(() => normalizeWalletAddress(publicKey), [publicKey]);

  const contextValue = useMemo(
    () => ({
      connected,
      walletAddress,
      walletName: wallet?.adapter?.name || '',
      canTransact: Boolean(connected && walletAddress && requestTransaction),
      connectWallet: async () => {},
      async sendPayment({ recipientAddress, amountAtomic, chainId, feeAtomic }) {
        if (!connected || !walletAddress || !requestTransaction) {
          throw new Error('Connect a supported Aleo wallet before trying to pay.');
        }

        const walletResult = await requestTransaction({
          address: walletAddress,
          chainId,
          transitions: [
            {
              program: 'credits.aleo',
              functionName: 'transfer_public_as_signer',
              inputs: [recipientAddress, `${amountAtomic}u64`],
            },
          ],
          fee: Number(feeAtomic),
          feePrivate: false,
        });

        return {
          rawResult: walletResult,
          transactionId: extractAleoTransactionId(walletResult),
        };
      },
    }),
    [connected, requestTransaction, wallet?.adapter?.name, walletAddress],
  );

  return <PaymentWalletContext.Provider value={contextValue}>{children}</PaymentWalletContext.Provider>;
}

function AleoWalletIntegration({ children }) {
  const wallets = useMemo(
    () => [
      new LeoWalletAdapter({
        appName: 'PPV Access',
      }),
      new PuzzleWalletAdapter({
        appName: 'PPV Access',
        appDescription: 'Pay-per-view video unlocks using blockchain payments.',
        appIconUrl: '',
        programIdPermissions: {
          [WalletAdapterNetwork.TestnetBeta]: ['credits.aleo'],
        },
      }),
      new FoxWalletAdapter({
        appName: 'PPV Access',
      }),
      new SoterWalletAdapter({
        appName: 'PPV Access',
      }),
    ],
    [],
  );

  return (
    <AleoWalletProvider
      wallets={wallets}
      network={WalletAdapterNetwork.TestnetBeta}
      decryptPermission={DecryptPermission.UponRequest}
      autoConnect
    >
      <WalletModalProvider>
        <AleoWalletBridge>{children}</AleoWalletBridge>
      </WalletModalProvider>
    </AleoWalletProvider>
  );
}

function EvmWalletProvider({ children }) {
  const [walletAddress, setWalletAddress] = useState('');
  const [walletName, setWalletName] = useState('Injected Wallet');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.ethereum) {
      return undefined;
    }

    async function syncWallet() {
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      setWalletAddress(accounts?.[0] || '');
      setWalletName(window.ethereum.isMetaMask ? 'MetaMask' : 'Injected Wallet');
    }

    function handleAccountsChanged(accounts) {
      setWalletAddress(accounts?.[0] || '');
    }

    syncWallet().catch(() => {});
    window.ethereum.on?.('accountsChanged', handleAccountsChanged);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
    };
  }, []);

  const contextValue = useMemo(
    () => ({
      connected: Boolean(walletAddress),
      walletAddress,
      walletName,
      canTransact: typeof window !== 'undefined' && Boolean(window.ethereum) && Boolean(walletAddress),
      async connectWallet() {
        if (typeof window === 'undefined' || !window.ethereum) {
          throw new Error('Install an EVM wallet such as MetaMask to continue.');
        }

        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        const nextWalletAddress = accounts?.[0] || '';
        setWalletAddress(nextWalletAddress);
        setWalletName(window.ethereum.isMetaMask ? 'MetaMask' : 'Injected Wallet');
        return nextWalletAddress;
      },
      async sendPayment({
        recipientAddress,
        amountAtomic,
        chainIdHex,
        networkName,
        rpcUrl,
        explorerTxBaseUrl,
        paymentAssetSymbol,
        paymentMode,
        tokenAddress,
      }) {
        if (typeof window === 'undefined' || !window.ethereum) {
          throw new Error('Install an EVM wallet such as MetaMask to continue.');
        }

        let senderAddress = walletAddress;
        if (!senderAddress) {
          const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
          senderAddress = accounts?.[0] || '';
          setWalletAddress(senderAddress);
        }

        if (!senderAddress) {
          throw new Error('Connect a supported EVM wallet before trying to pay.');
        }

        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: chainIdHex }],
          });
        } catch (switchError) {
          if (switchError?.code !== 4902) {
            throw switchError;
          }

          const explorerOrigin = extractExplorerOrigin(explorerTxBaseUrl);
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: chainIdHex,
                chainName: networkName,
                rpcUrls: [rpcUrl],
                blockExplorerUrls: explorerOrigin ? [explorerOrigin] : [],
                nativeCurrency: {
                  name: paymentAssetSymbol,
                  symbol: paymentAssetSymbol,
                  decimals: 18,
                },
              },
            ],
          });
        }

        const transactionId = await window.ethereum.request({
          method: 'eth_sendTransaction',
          params: [
            paymentMode === 'erc20'
              ? {
                  from: senderAddress,
                  to: tokenAddress,
                  value: '0x0',
                  data: erc20Interface.encodeFunctionData('transfer', [recipientAddress, BigInt(amountAtomic)]),
                }
              : {
                  from: senderAddress,
                  to: recipientAddress,
                  value: toHexQuantity(amountAtomic),
                },
          ],
        });

        return {
          transactionId,
        };
      },
    }),
    [walletAddress, walletName],
  );

  return <PaymentWalletContext.Provider value={contextValue}>{children}</PaymentWalletContext.Provider>;
}

export function PaymentWalletProvider({ children }) {
  if (blockchainConfig.blockchain === 'aleo') {
    return <AleoWalletIntegration>{children}</AleoWalletIntegration>;
  }

  if (blockchainConfig.blockchain === 'atribium') {
    return <EvmWalletProvider>{children}</EvmWalletProvider>;
  }

  return (
    <StaticWalletProvider
      value={{
        connected: false,
        walletAddress: '',
        walletName: '',
        canTransact: false,
        connectWallet: async () => {},
        async sendPayment() {
          throw new Error(
            `${blockchainConfig.displayName} wallet integration is not wired yet. Add the wallet adapter details to finish the migration.`,
          );
        },
      }}
    >
      {children}
    </StaticWalletProvider>
  );
}

export function PaymentWalletButton() {
  const { connected, connectWallet, walletName } = useContext(PaymentWalletContext);

  if (blockchainConfig.blockchain === 'aleo') {
    return <WalletMultiButton />;
  }

  if (blockchainConfig.blockchain === 'atribium') {
    return (
      <button className="wallet-placeholder-button" type="button" onClick={() => connectWallet()}>
        {connected ? `${walletName} Connected` : 'Connect Wallet'}
      </button>
    );
  }

  return (
    <button className="wallet-placeholder-button" type="button" disabled>
      Wallet Setup Required
    </button>
  );
}

export function usePaymentWallet() {
  return useContext(PaymentWalletContext);
}
