
import React from 'react';
import type { IconProps } from './Icon';

const MenuIcon: React.FC<IconProps> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M2 12h20" />
    <path d="M2 6h20" />
    <path d="M2 18h20" />
  </svg>
);

export default MenuIcon;
