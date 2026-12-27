import React from 'react';

interface MurrCoinIconProps {
  className?: string;
}

/**
 * Единый пиксельный SVG-значок золотого Мурр-коина (16×16 crispEdges) в стиле PS1/16-bit.
 */
export const MurrCoinIcon: React.FC<MurrCoinIconProps> = ({className = 'h-4 w-4'}) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    shapeRendering="crispEdges"
    aria-hidden="true"
    className={`inline-block shrink-0 align-middle ${className}`}
  >
    {/* Чёрная пиксельная обводка монеты */}
    <rect x="5" y="1" width="6" height="1" fill="#090410" />
    <rect x="3" y="2" width="2" height="1" fill="#090410" />
    <rect x="11" y="2" width="2" height="1" fill="#090410" />
    <rect x="2" y="3" width="1" height="2" fill="#090410" />
    <rect x="13" y="3" width="1" height="2" fill="#090410" />
    <rect x="1" y="5" width="1" height="6" fill="#090410" />
    <rect x="14" y="5" width="1" height="6" fill="#090410" />
    <rect x="2" y="11" width="1" height="2" fill="#090410" />
    <rect x="13" y="11" width="1" height="2" fill="#090410" />
    <rect x="3" y="13" width="2" height="1" fill="#090410" />
    <rect x="11" y="13" width="2" height="1" fill="#090410" />
    <rect x="5" y="14" width="6" height="1" fill="#090410" />

    {/* Золотое тело монеты */}
    <rect x="5" y="2" width="6" height="12" fill="#FBBF24" />
    <rect x="3" y="3" width="10" height="10" fill="#FBBF24" />
    <rect x="2" y="5" width="12" height="6" fill="#FBBF24" />

    {/* Верхний блик */}
    <rect x="5" y="3" width="5" height="1" fill="#FEF08A" />
    <rect x="4" y="4" width="2" height="2" fill="#FEF08A" />

    {/* Нижняя тень */}
    <rect x="6" y="12" width="5" height="1" fill="#B45309" />
    <rect x="11" y="10" width="2" height="2" fill="#D97706" />

    {/* Пиксельная лапка внутри монеты */}
    <rect x="6" y="8" width="4" height="3" fill="#B45309" />
    <rect x="5" y="6" width="1" height="2" fill="#B45309" />
    <rect x="7" y="5" width="2" height="2" fill="#B45309" />
    <rect x="10" y="6" width="1" height="2" fill="#B45309" />
  </svg>
);
