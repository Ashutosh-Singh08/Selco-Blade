import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import PageHead from './PageHead';
import Analytics from './Analytics';
import Navbar from './Navbar';
import Footer from './Footer';

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return <><PageHead /><Navbar /><main><Outlet /></main><Footer /><Analytics /></>;
}
