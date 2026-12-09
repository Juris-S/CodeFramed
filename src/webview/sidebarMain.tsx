import React from 'react';
import { createRoot } from 'react-dom/client';
import { SidebarApp } from './sidebar';
import './styles.css';

createRoot(document.getElementById('root')!).render(<SidebarApp />);
