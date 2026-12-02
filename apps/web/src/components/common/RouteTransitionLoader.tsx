import React, { useLayoutEffect, useRef, memo } from 'react';
import { useLocation } from 'react-router-dom';
import './routeTransitionLoader.css';

const ROUTE_BAR_KEYFRAMES: Keyframe[] = [
  { transform: 'scaleX(0)', opacity: 1, offset: 0 },
  { transform: 'scaleX(0.75)', opacity: 1, offset: 0.45 },
  { transform: 'scaleX(1)', opacity: 1, offset: 0.78 },
  { transform: 'scaleX(1)', opacity: 0, offset: 1 },
];

export const RouteTransitionLoader: React.FC = memo(() => {
  const { pathname, search } = useLocation();
  const barRef = useRef<HTMLDivElement | null>(null);
  const activeAnimRef = useRef<Animation | null>(null);
  const isFirstRender = useRef(true);

  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const barEl = barRef.current;
    if (!barEl || typeof barEl.animate !== 'function') {
      return;
    }

    activeAnimRef.current?.cancel();
    activeAnimRef.current = barEl.animate(ROUTE_BAR_KEYFRAMES, {
      duration: 420,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });
  }, [pathname, search]);

  return (
    <div className="tku-route-loader-bar-container" aria-hidden="true">
      <div ref={barRef} className="tku-route-loader-bar" />
    </div>
  );
});

RouteTransitionLoader.displayName = 'RouteTransitionLoader';

export default RouteTransitionLoader;
