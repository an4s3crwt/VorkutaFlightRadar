import React, { useState, useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../Navbar';
import './Layout.css';

export default function Layout() {
  const [navbarVisible, setNavbarVisible] = useState(true);
  const cursorRef = useRef(null);

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('app-theme') || 'light';
  });

  // Sincroniza el tema con <html> para que Tailwind (dark:) y tus variables CSS coincidan siempre
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('app-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  // Cursor personalizado optimizado (60fps con GPU + delegación de eventos para todas las rutas)
  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor || window.matchMedia('(pointer: coarse)').matches) return;

    const moveCursor = (e) => {
      cursor.style.opacity = '1';
      cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
    };

    const handleMouseOver = (e) => {
      if (e.target.closest('a, button, input, select, [role="button"], .theme-toggle')) {
        cursor.classList.add('cursor-hover');
      }
    };

    const handleMouseOut = (e) => {
      if (e.target.closest('a, button, input, select, [role="button"], .theme-toggle')) {
        cursor.classList.remove('cursor-hover');
      }
    };

    const handleMouseLeave = () => {
      cursor.style.opacity = '0';
    };

    document.addEventListener('mousemove', moveCursor, { passive: true });
    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mouseout', handleMouseOut);
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      document.removeEventListener('mousemove', moveCursor);
      document.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mouseout', handleMouseOut);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div className={`app-layout ${theme}`}>
      <Navbar
        visible={navbarVisible}
        setVisible={setNavbarVisible}
        theme={theme}
        toggleTheme={toggleTheme}
      />

      <main className={`content-area ${navbarVisible ? '' : 'navbar-hidden'}`}>
        <Outlet />
      </main>

      <div ref={cursorRef} className="custom-cursor" />
    </div>
  );
}