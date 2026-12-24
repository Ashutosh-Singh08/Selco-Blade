import { createContext, useContext } from 'react';
import { useLocation } from 'react-router-dom';

export const PageData = createContext({});

// Never reuse one page's server-rendered product or results on another route.
export function usePageData() {
  const data = useContext(PageData);
  const { pathname, search } = useLocation();
  if (data.pathname === pathname && (pathname === '/' || !data.listing || data.search === search)) return data;
  return {};
}
