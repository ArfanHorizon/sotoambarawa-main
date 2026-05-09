import React from 'react';
import type { IconProps } from './Icon';

const BowlIcon: React.FC<IconProps> = ({ className }) => (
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
    className={className}>
      <path d="M12 5c-5.5 0-10 4.5-10 10h20c0-5.5-4.5-10-10-10z" />
      <path d="M12 15s-2-2-2-4" />
      <path d="M16 11s-2-2-2-4" />
  </svg>
);

export default BowlIcon;
