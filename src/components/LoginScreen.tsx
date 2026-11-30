import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useTripStore } from '../store/tripStore';
import { fetchAppFlag } from '../services/tripApi';
import { captureSignupAttribution } from '../utils/signupAttribution';
import {
  asCopyString,
  DEFAULT_LANDING_HEADLINE,
  DEFAULT_LANDING_INVITE_BLURB,
  DEFAULT_LANDING_TAGLINE,
} from '../utils/landingCopy';
import { IconShield, IconAlertCircle, IconCheck, IconLock } from './Icons';
import { triggerHaptic } from '../utils/haptics';
import { TurnstileWidget } from './TurnstileWidget';
import { PulseLoader } from './PulseLoader';

export const DEFAULT_LANDING_BACKDROP = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1000&auto=format&fit=crop';

export function LoginScreen() {
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';
  const navigate = useNavigate();

  const session = useAuthStore((s) => s.session);
  const initialized = useAuthStore((s) => s.initialized);
  const initialize = useAuthStore((s) => s.initialize);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const authError = useAuthStore((s) => s.authError);
  const clearAuthError = useAuthStore((s) => s.clearAuthError);
  const setAuthBusyLabel = useAuthStore((s) => s.setAuthBusyLabel);

  const isSuperadmin = useTripStore((s) => s.isSuperadmin);
  const setUserIdentity = useTripStore((s) => s.setUserIdentity);
  const boardingPassEnabled = useTripStore((s) => s.isFeatureEnabled('boardingPassLogin'));
  const signInSuperadmin = useAuthStore((s) => s.signInSuperadmin);
  const requestSuperadminPasswordReset = useAuthStore((s) => s.requestSuperadminPasswordReset);

  const [persona, setPersona] = useState<'traveler' | 'admin'>('traveler');
  const [signInsPaused, setSignInsPaused] = useState(false);
  const [landingBackdrop, setLandingBackdrop] = useState<string>(() => {
    try {
      return localStorage.getItem('tt-landing-bg-cache') || DEFAULT_LANDING_BACKDROP;
    } catch {
      return DEFAULT_LANDING_BACKDROP;
    }
  });
  const [landingHeadline, setLandingHeadline] = useState(DEFAULT_LANDING_HEADLINE);
  const [landingTagline, setLandingTagline] = useState(DEFAULT_LANDING_TAGLINE);
  const [landingInviteBlurb, setLandingInviteBlurb] = useState(DEFAULT_LANDING_INVITE_BLURB);
  const [quickJoinCode, setQuickJoinCode] = useState('');
  const [honeypotVal, setHoneypotVal] = useState('');

  // Boarding Pass only: rotating destination-photo backdrop. Left empty when
  // the flag is off (and no network call is made) -- the classic single
  // `landingBackdrop` above still drives that screen unchanged.
  const [boardingPassBackdrops, setBoardingPassBackdrops] = useState<string[]>([]);
  const [bgIndex, setBgIndex] = useState(0);
  const backdropRotation = boardingPassBackdrops.length > 0 ? boardingPassBackdrops : [landingBackdrop];

  // Superadmin credentials form states
  const [adminMode, setAdminMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');
  const [isSubmittingAdmin, setIsSubmittingAdmin] = useState(false);
  const [adminCaptchaToken, setAdminCaptchaToken] = useState<string | undefined>(undefined);
  const requiresAdminCaptcha = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => {
    captureSignupAttribution(searchParams.toString());
    initialize();
  }, [initialize, searchParams]);

  // Superadmin-set gates & dynamic backdrop
  useEffect(() => {
    fetchAppFlag('signup_gate')
      .then((v) => setSignInsPaused(v === true))
      .catch(() => {});

    fetchAppFlag('landing_backdrop_url')
      .then((v) => {
        if (typeof v === 'string' && v.trim()) {
          setLandingBackdrop(v.trim());
          try { localStorage.setItem('tt-landing-bg-cache', v.trim()); } catch {}
        }
      })
      .catch(() => {});

    fetchAppFlag('landing_headline')
      .then((v) => setLandingHeadline(asCopyString(v, DEFAULT_LANDING_HEADLINE)))
      .catch(() => {});
    fetchAppFlag('landing_tagline')
      .then((v) => setLandingTagline(asCopyString(v, DEFAULT_LANDING_TAGLINE)))
      .catch(() => {});
    fetchAppFlag('landing_invite_blurb')
      .then((v) => setLandingInviteBlurb(asCopyString(v, DEFAULT_LANDING_INVITE_BLURB)))
      .catch(() => {});
  }, []);

  // Boarding Pass only: the rotating-photo array. Skipped entirely when the
  // flag is off, so the classic screen makes no extra network call.
  useEffect(() => {
    if (!boardingPassEnabled) return;
    fetchAppFlag('landing_backdrop_urls')
      .then((v) => {
        if (Array.isArray(v) && v.every((u) => typeof u === 'string') && v.length > 0) {
          setBoardingPassBackdrops(v as string[]);
        }
      })
      .catch(() => {});
  }, [boardingPassEnabled]);

  useEffect(() => {
    if (!boardingPassEnabled || backdropRotation.length <= 1) return;
    const id = setInterval(() => {
      setBgIndex((i) => (i + 1) % backdropRotation.length);
    }, 5000);
    return () => clearInterval(id);
  }, [boardingPassEnabled, backdropRotation.length]);

  const syncRealIdentity = () => {
    const sessionState = useAuthStore.getState().session;
    if (sessionState?.user?.id) {
      const displayName =
        (sessionState.user.user_metadata?.full_name as string | undefined) ||
        (sessionState.user.user_metadata?.name as string | undefined) ||
        'Super Admin';
      setUserIdentity(sessionState.user.id, displayName);
    }
  };

  const handleQuickJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypotVal) return;
    const code = quickJoinCode.trim();
    if (!code) return;
    triggerHaptic('medium');
    navigate(`/join/${encodeURIComponent(code)}`);
  };

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setAdminSuccess('');
    setIsSubmittingAdmin(true);
    setAuthBusyLabel('Signing in…');
    try {
      const ok = await signInSuperadmin(email, password, adminCaptchaToken);
      if (!ok) {
        setAdminError(useAuthStore.getState().authError || 'Invalid email or password.');
        return;
      }
      syncRealIdentity();
      setAdminSuccess('Superadmin privileges activated!');
      triggerHaptic('success');
      setTimeout(() => {
        navigate(redirectPath, { replace: true });
      }, 500);
    } finally {
      setIsSubmittingAdmin(false);
      setAuthBusyLabel(null);
    }
  };

  const handleAdminForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setAdminSuccess('');
    setIsSubmittingAdmin(true);
    try {
      const res = await requestSuperadminPasswordReset(email);
      if (res.success) {
        setAdminSuccess(res.message);
        triggerHaptic('success');
      } else {
        setAdminError(res.message);
        triggerHaptic('warning');
      }
    } finally {
      setIsSubmittingAdmin(false);
    }
  };

  if (!initialized) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '100dvh' }}>
        <PulseLoader label="Loading…" />
      </div>
    );
  }

  if (session || isSuperadmin) {
    return <Navigate to={redirectPath} replace />;
  }

  return (
    <div className={`login-screen-wrap${boardingPassEnabled ? ' boarding-pass-mode' : ''}`}>
      {/* Scenic Background & Ambient decorative layers */}
      {persona === 'traveler' && boardingPassEnabled ? (
        <>
          <div className="login-landing-scenic-stack" aria-hidden="true">
            {backdropRotation.map((url, i) => (
              <div
                key={url + i}
                className="login-landing-scenic-layer"
                style={{ backgroundImage: `url("${url}")`, opacity: i === bgIndex ? 1 : 0 }}
              />
            ))}
          </div>
          <div className="login-landing-scenic-scrim" aria-hidden="true" />
        </>
      ) : (
        <div
          className="login-landing-scenic-bg"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(7, 11, 18, 0.28) 0%, rgba(7, 11, 18, 0.78) 52%, #070B12 100%), url("${landingBackdrop}")`,
          }}
          aria-hidden="true"
        />
      )}
      <div className="login-ambient-mesh" aria-hidden="true" />
      <div className="login-flight-grid" aria-hidden="true" />

      <div className="login-landing-container fade-in">
        {persona === 'traveler' ? (
          boardingPassEnabled ? (
          <>
            {/* Top Hero Section, boarding-pass style. The container uses
                justify-content:space-between, which used to split its space
                between this header and the in-flow ticket -- now that the
                ticket is position:fixed, this header is the ONLY flow
                child, so it gets pinned to the bottom by space-between
                unless it keeps something after it. The feature pills live
                inside the header (not as a sibling) so they stay part of
                the same flex item and render near the top, not hidden
                behind the fixed ticket at the bottom. The header's own
                margin-bottom:auto is cancelled for the same reason -- it
                would otherwise push this whole block to the bottom too. */}
            <header className="login-landing-hero" style={{ marginBottom: 0 }}>
              <div className="login-landing-badge">
                <span>🌴</span> PARADISE EDITION · 2026
              </div>
              <h1 className="login-landing-title">{landingHeadline}</h1>
              <p className="login-landing-subtitle">
                {landingTagline}
              </p>
              {backdropRotation.length > 1 && (
                <div className="bp-rotation-dots" aria-hidden="true">
                  {backdropRotation.map((url, i) => (
                    <span key={url + i} data-active={i === bgIndex} />
                  ))}
                </div>
              )}

              {/* Fills the open photo space with the same translucent glass
                  pills the classic screen already uses. */}
              <div className="login-feature-pills" role="list" aria-label="Key app features">
                <div className="login-feature-pill" role="listitem">
                  <span className="login-pill-icon" aria-hidden="true">⚡</span>
                  <span>100% Offline-First</span>
                </div>
                <div className="login-feature-pill" role="listitem">
                  <span className="login-pill-icon" aria-hidden="true">⚖️</span>
                  <span>Smart Splits</span>
                </div>
                <div className="login-feature-pill" role="listitem">
                  <span className="login-pill-icon" aria-hidden="true">🌐</span>
                  <span>Instant Sync</span>
                </div>
              </div>
            </header>

            {/* Boarding-pass ticket: reuses the app's existing .boarding-pass /
                .bp-* design language (see BoardingPassHeroCard.tsx) rather than
                a bespoke card, so this reads as the same product. */}
            <main className="boarding-pass login-boarding-pass">
              <div className="bp-seam-perf" aria-hidden="true" />

              <div className="bp-ticket-fields">
                <div>
                  <div className="bp-eyebrow">Passenger</div>
                  <div className="bp-title">You</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="bp-eyebrow">Status</div>
                  <div className="bp-meta" style={{ marginTop: '2px' }}>Not signed in</div>
                </div>
              </div>

              {authError && (
                <div role="alert" className="login-alert-banner danger">
                  <div className="login-alert-header">
                    <IconAlertCircle size={15} />
                    <span>{authError}</span>
                  </div>
                  <div className="login-alert-actions">
                    <button
                      type="button"
                      onClick={clearAuthError}
                      className="login-alert-dismiss-btn"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {signInsPaused && (
                <div role="alert" className="login-alert-banner warning">
                  <IconAlertCircle size={15} />
                  <span>New sign-ins are temporarily paused. Please check back shortly.</span>
                </div>
              )}

              <button
                type="button"
                disabled={signInsPaused}
                onClick={() => {
                  triggerHaptic('medium');
                  signInWithGoogle(redirectPath);
                }}
                className="login-btn-google"
                title="Sign in with Google Account"
              >
                <svg viewBox="0 0 24 24" width="20" height="20" className="login-google-icon" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                <span>Board with Google</span>
              </button>

              <p className="login-legal-consent-notice" style={{ margin: 0 }}>
                By boarding, you agree to our{' '}
                <Link to="/terms" className="login-legal-link">Terms</Link>
                {' '}&amp;{' '}
                <Link to="/privacy" className="login-legal-link">Privacy Policy</Link>.
              </p>

              <form onSubmit={handleQuickJoinSubmit} className="login-inline-join-wrap bp-join-box">
                <div style={{ display: 'none' }} aria-hidden="true">
                  <label htmlFor="landing_join_hp_bp">Leave empty</label>
                  <input
                    id="landing_join_hp_bp"
                    type="text"
                    name="landing_join_hp"
                    value={honeypotVal}
                    onChange={(e) => setHoneypotVal(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>
                <div className="login-gate-input-pill">
                  <span className="login-gate-prefix">GATE CODE</span>
                  <input
                    type="text"
                    placeholder="• • • • • •"
                    value={quickJoinCode}
                    onChange={(e) => setQuickJoinCode(e.target.value.toUpperCase())}
                    className="login-gate-field"
                    aria-label="Enter 6-digit trip code"
                    maxLength={10}
                    autoComplete="off"
                    spellCheck="false"
                  />
                  <span className="login-gate-suffix">6 DIGITS</span>
                </div>
                <button
                  type="submit"
                  disabled={!quickJoinCode.trim()}
                  className="login-inline-join-btn bp-join-btn"
                >
                  Join
                </button>
              </form>

              <div className="bp-stub-foot">
                <span className="bp-barcode-ticks" aria-hidden="true">▌│█║▌║▌║</span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setPersona('admin');
                  }}
                  className="landing-glass-footer-link"
                >
                  Staff ›
                </button>
              </div>
            </main>
          </>
          ) : (
          <>
            {/* Top Hero Section (Public Visitor Experience) */}
            <header className="login-landing-hero">
              <div className="login-landing-badge">
                <span>🌴</span> PARADISE EDITION · 2026
              </div>
              <h1 className="login-landing-title">{landingHeadline}</h1>
              <p className="login-landing-subtitle">
                {landingTagline}
              </p>
            </header>

            {/* Feature Highlights Capsule Strip */}
            <div className="login-feature-pills" role="list" aria-label="Key app features">
              <div className="login-feature-pill" role="listitem">
                <span className="login-pill-icon" aria-hidden="true">⚡</span>
                <span>100% Offline-First</span>
              </div>
              <div className="login-feature-pill" role="listitem">
                <span className="login-pill-icon" aria-hidden="true">⚖️</span>
                <span>Smart Splits</span>
              </div>
              <div className="login-feature-pill" role="listitem">
                <span className="login-pill-icon" aria-hidden="true">🌐</span>
                <span>Instant Sync</span>
              </div>
            </div>

            {/* Bottom Compact Action Hub */}
            <main className="landing-glass-card">
              {authError && (
                <div role="alert" className="login-alert-banner danger">
                  <div className="login-alert-header">
                    <IconAlertCircle size={15} />
                    <span>{authError}</span>
                  </div>
                  <div className="login-alert-actions">
                    <button
                      type="button"
                      onClick={clearAuthError}
                      className="login-alert-dismiss-btn"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {signInsPaused && (
                <div role="alert" className="login-alert-banner warning">
                  <IconAlertCircle size={15} />
                  <span>New sign-ins are temporarily paused. Please check back shortly.</span>
                </div>
              )}

              {/* Primary Action: Google Sign In */}
              <button
                type="button"
                disabled={signInsPaused}
                onClick={() => {
                  triggerHaptic('medium');
                  signInWithGoogle(redirectPath);
                }}
                className="login-btn-google"
                title="Sign in with Google Account"
              >
                <svg viewBox="0 0 24 24" width="20" height="20" className="login-google-icon" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Legal Agreement Pre-Consent Notice */}
              <p className="login-legal-consent-notice">
                By continuing, you agree to our{' '}
                <Link to="/terms" className="login-legal-link">Terms of Service</Link>
                {' '}and{' '}
                <Link to="/privacy" className="login-legal-link">Privacy Policy</Link>.
              </p>

              {/* Subtle Divider */}
              <div className="login-divider" aria-hidden="true">
                <span>{landingInviteBlurb}</span>
              </div>

              {/* Inline Join with 6-digit Code */}
              <form onSubmit={handleQuickJoinSubmit} className="login-inline-join-wrap">
                {/* Honeypot field - visually hidden to trap bots */}
                <div style={{ display: 'none' }} aria-hidden="true">
                  <label htmlFor="landing_join_hp">Leave empty</label>
                  <input
                    id="landing_join_hp"
                    type="text"
                    name="landing_join_hp"
                    value={honeypotVal}
                    onChange={(e) => setHoneypotVal(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Enter 6-digit trip code"
                  value={quickJoinCode}
                  onChange={(e) => setQuickJoinCode(e.target.value)}
                  className="login-inline-join-input"
                  aria-label="Enter 6-digit trip code"
                />
                <button
                  type="submit"
                  disabled={!quickJoinCode.trim()}
                  className="login-inline-join-btn"
                >
                  Join
                </button>
              </form>

              {/* Footer: Centered Trust Seal & Superadmin Switch */}
              <footer className="landing-glass-footer">
                <div className="login-security-seal">
                  <IconLock size={12} className="login-lock-icon" />
                  <span>256-BIT ENCRYPTION · SECURE SYNC</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setPersona('admin');
                  }}
                  className="landing-glass-footer-link"
                >
                  Superadmin
                </button>
              </footer>
            </main>
          </>
          )
        ) : (
          /* Superadmin Mode */
          <main className="landing-glass-card">
            <div className="landing-admin-header">
              <div className="u-row-8">
                <div className="login-admin-banner-icon">
                  <IconShield size={16} />
                </div>
                <div>
                  <div className="login-admin-banner-title">Master Ops Cockpit</div>
                  <div className="login-admin-banner-sub">Authorized personnel credentials required</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPersona('traveler');
                }}
                className="landing-glass-footer-link"
                style={{ color: '#38BDF8', fontWeight: 600 }}
              >
                ← Back to Traveler
              </button>
            </div>

            {adminError && (
              <div role="alert" className="login-alert-banner danger">
                <IconAlertCircle size={14} />
                <span>{adminError}</span>
              </div>
            )}

            {adminSuccess && (
              <div role="alert" className="login-alert-banner success">
                <IconCheck size={14} />
                <span>{adminSuccess}</span>
              </div>
            )}

            {adminMode === 'login' ? (
              <form onSubmit={handleAdminLoginSubmit} className="login-form-fields">
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-email">Admin Email</label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="email"
                    className="input-field login-input-field"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@triptracker.local"
                  />
                </div>

                <div className="form-group">
                  <div className="login-field-header-row">
                    <label className="form-label" htmlFor="admin-password" style={{ margin: 0 }}>Password</label>
                    <button
                      type="button"
                      className="login-forgot-link-btn"
                      onClick={() => {
                        triggerHaptic('light');
                        setAdminError('');
                        setAdminSuccess('');
                        setAdminMode('forgot');
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    className="input-field login-input-field font-mono"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                  />
                </div>

                {requiresAdminCaptcha && (
                  <TurnstileWidget onVerify={setAdminCaptchaToken} onError={() => setAdminCaptchaToken(undefined)} />
                )}

                <button
                  type="submit"
                  className="login-btn-admin-submit"
                  disabled={isSubmittingAdmin || (requiresAdminCaptcha && !adminCaptchaToken)}
                  onClick={() => triggerHaptic('medium')}
                >
                  <IconShield size={16} />
                  <span>{isSubmittingAdmin ? 'Authenticating...' : '⚡ Unlock Cockpit & Admin Tools'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminForgotSubmit} className="login-form-fields">
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-reset-email">Admin Email</label>
                  <input
                    id="admin-reset-email"
                    type="email"
                    required
                    autoComplete="email"
                    className="input-field login-input-field"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@triptracker.local"
                  />
                </div>

                <div className="login-form-actions-row">
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ flex: 1, padding: '11px' }}
                    onClick={() => {
                      triggerHaptic('light');
                      setAdminError('');
                      setAdminSuccess('');
                      setAdminMode('login');
                    }}
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="login-btn-admin-submit"
                    style={{ flex: 1.5, marginTop: 0 }}
                    disabled={isSubmittingAdmin}
                    onClick={() => triggerHaptic('medium')}
                  >
                    {isSubmittingAdmin ? 'Sending...' : 'Send Reset Link'}
                  </button>
                </div>
              </form>
            )}

            <footer className="landing-glass-footer" style={{ justifyContent: 'center' }}>
              <div className="login-security-seal" style={{ margin: 0 }}>
                <IconLock size={12} className="login-lock-icon" />
                <span>256-BIT ENCRYPTED · RLS PROTECTED</span>
              </div>
            </footer>
          </main>
        )}
      </div>
    </div>
  );
}
