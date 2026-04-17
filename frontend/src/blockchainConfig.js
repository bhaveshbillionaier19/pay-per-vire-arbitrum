function normalizeBlockchainName(value) {
  const normalized = String(value || 'arbitrum').trim().toLowerCase();
  return normalized === 'atribium' ? 'arbitrum' : normalized;
}

function titleCase(value) {
  return String(value || '')
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

const blockchain = normalizeBlockchainName(import.meta.env.VITE_BLOCKCHAIN);

export const blockchainConfig = {
  blockchain,
  displayName:
    import.meta.env.VITE_BLOCKCHAIN_DISPLAY_NAME ||
    (blockchain === 'aleo' ? 'Aleo' : blockchain === 'arbitrum' ? 'Arbitrum' : titleCase(blockchain)),
};
