'use client';

import { useEffect } from 'react';

export interface FlyRequest {
  id: number;
  src: string;
  fromRect: { left: number; top: number; width: number; height: number };
}

export interface FlyToCartProps {
  request: FlyRequest | null;
  onComplete: () => void;
}

export function FlyToCart({ request, onComplete }: FlyToCartProps) {
  useEffect(() => {
    if (!request) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onComplete();
      return;
    }

    const target = document.querySelector<HTMLElement>('[data-cart-target]');
    if (!target) {
      onComplete();
      return;
    }

    const toRect = target.getBoundingClientRect();
    const img = document.createElement('img');
    img.src = request.src;
    img.alt = '';
    img.className = 'fixed z-50 h-[92px] w-[92px] rounded-full object-cover pointer-events-none';
    img.style.left = `${request.fromRect.left + request.fromRect.width / 2 - 46}px`;
    img.style.top = `${request.fromRect.top + request.fromRect.height / 2 - 46}px`;
    document.body.appendChild(img);

    const dx = toRect.left + toRect.width / 2 - (request.fromRect.left + request.fromRect.width / 2);
    const dy = toRect.top + toRect.height / 2 - (request.fromRect.top + request.fromRect.height / 2);

    const anim = img.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${Math.min(dy * 0.4, -36)}px) scale(0.7)`, opacity: 0.95 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.22)`, opacity: 0.2 },
      ],
      { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
    );

    anim.onfinish = () => {
      img.remove();
      target.classList.remove('cart-bump');
      void target.offsetWidth;
      target.classList.add('cart-bump');
      onComplete();
    };

    return () => {
      anim.cancel();
      img.remove();
    };
  }, [request, onComplete]);

  return null;
}
