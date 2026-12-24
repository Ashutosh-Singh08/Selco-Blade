import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { PageData } from './lib/pageData';
import { headHtml, metadata, serialize } from './lib/seo';

export function render(template, data) {
  const path = data.notFound ? '/404' : data.pathname;
  const body = renderToString(
    <PageData.Provider value={data}>
      <StaticRouter location={path + (data.search || '')}>
        <AuthProvider><CartProvider><App /></CartProvider></AuthProvider>
      </StaticRouter>
    </PageData.Provider>
  );
  const head = headHtml(metadata(path, data, data.search));
  return template.replace(/<!--page-meta-->[\s\S]*?<!--\/page-meta-->/, () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div><script type="application/json" id="page-data">${serialize(data)}</script>`);
}
