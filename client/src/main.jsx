import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import { BrowserRouter } from 'react-router-dom';
import { PageData } from './lib/pageData';
import './styles.css';
import './storefront.css';

const initial = JSON.parse(document.getElementById('page-data')?.textContent || '{}');

const app = (
  <React.StrictMode>
    <AuthProvider>
      <CartProvider>
        <PageData.Provider value={initial}>
          <BrowserRouter><App /></BrowserRouter>
        </PageData.Provider>
      </CartProvider>
    </AuthProvider>
  </React.StrictMode>
);

const root = document.getElementById('root');
if (initial.pathname === location.pathname && initial.search === location.search && !initial.notFound) {
  ReactDOM.hydrateRoot(root, app);
} else {
  ReactDOM.createRoot(root).render(app);
}
