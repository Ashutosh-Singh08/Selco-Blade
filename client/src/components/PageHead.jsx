import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getApplication, getCategories, getCompanyProfile, getProduct } from '../lib/api';
import { usePageData } from '../lib/pageData';
import { headTags, metadata } from '../lib/seo';

function setHead(meta) {
  document.head.querySelectorAll('[data-seo], title').forEach(el => el.remove());
  for (const [tag, attributes, text] of headTags(meta)) {
    const el = document.createElement(tag);
    el.dataset.seo = '';
    for (const [key,value] of Object.entries(attributes)) el.setAttribute(key, value);
    if (text) el.textContent = text;
    document.head.appendChild(el);
  }
}

export default function PageHead() {
  const { pathname, search } = useLocation();
  const initial = usePageData();
  useEffect(() => {
    let live = true;
    async function update() {
      const [,group,slug] = pathname.split('/');
      const data = { ...initial };
      if (!initial.pathname) setHead(metadata(pathname, {}, search));
      try {
        if (data.notFound) return setHead(metadata(pathname, data, search));
        if (group === 'products' && slug) data.product = (await getProduct(slug)).data;
        if (group === 'applications' && slug) data.application = (await getApplication(slug)).data;
        if (group === 'categories' && slug) data.category = (await getCategories()).data.find(c => c.slug === slug && c.productCount);
        if (pathname === '/' || pathname === '/contact') data.company = (await getCompanyProfile()).data;
      } catch (error) {
        if (error.status === 404) data.notFound = true;
      }
      if (live) setHead(metadata(pathname, data, search));
    }
    update();
    return () => { live = false; };
  }, [pathname,search]);
  return null;
}
