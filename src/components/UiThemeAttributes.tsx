import { useEffect } from 'react';
import { useTripStore } from '../store/tripStore';
import { applyReduceMotionAttr } from '../utils/reduceMotionPref';

/**
 * Keeps :root data-calm-ui / data-horizon-ui in sync for every route
 * (including /login and other public pages that never mount App.tsx).
 * Horizon ON overrides Calm look via CSS source order.
 */
export function UiThemeAttributes() {
  const userId = useTripStore((s) => s.userId);
  const isFeatureEnabled = useTripStore((s) => s.isFeatureEnabled);
  const isCalmPassportUi = isFeatureEnabled('enableCalmPassportUi', { userId: userId || undefined });
  const isHorizonUi = isFeatureEnabled('enableHorizonUi', { userId: userId || undefined });

  const isWebTealTheme = isFeatureEnabled('enableWebTealTheme', { userId: userId || undefined });

  useEffect(() => {
    const root = document.documentElement;
    if (isCalmPassportUi) root.setAttribute('data-calm-ui', 'on');
    else root.removeAttribute('data-calm-ui');
    return () => root.removeAttribute('data-calm-ui');
  }, [isCalmPassportUi]);

  useEffect(() => {
    const root = document.documentElement;
    if (isHorizonUi) root.setAttribute('data-horizon-ui', 'on');
    else root.removeAttribute('data-horizon-ui');
    return () => root.removeAttribute('data-horizon-ui');
  }, [isHorizonUi]);

  useEffect(() => {
    const root = document.documentElement;
    if (isWebTealTheme) root.setAttribute('data-web-teal', 'on');
    else root.removeAttribute('data-web-teal');
    return () => root.removeAttribute('data-web-teal');
  }, [isWebTealTheme]);

  useEffect(() => {
    applyReduceMotionAttr();
  }, []);

  return null;
}
