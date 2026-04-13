import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import { PaymentWalletProvider } from './wallet';

function Root() {
  return (
    <React.StrictMode>
      <PaymentWalletProvider>
          <App />
      </PaymentWalletProvider>
    </React.StrictMode>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root />);
