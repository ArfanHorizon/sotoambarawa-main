import React from 'react';
import type { IconProps } from './Icon';

const LeafIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M11 20A7 7 0 0 1 4 13H2a10 10 0 0 0 10 10z"/>
        <path d="M12 18a7 7 0 0 0 7-7h2a10 10 0 0 1-10 10z"/>
        <path d="M14 14a7 7 0 0 1-7-7V2a10 10 0 0 0 10 10z"/>
    </svg>
);

export default LeafIcon;