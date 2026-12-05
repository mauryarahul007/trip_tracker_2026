import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useAuthStore } from '../store/authStore';
import { useTripStore } from '../store/tripStore';
import { fetchAppFlag } from '../services/tripApi';
import { captureSignupAttribution } from '../utils/signupAttribution';
import {
  asCopyString,
  DEFAULT_LANDING_HEADLINE,
  DEFAULT_LANDING_TAGLINE,
} from '../utils/landingCopy';
import { IconShield, IconAlertCircle, IconCheck, IconLock, IconMapPin, IconWallet, IconMembers, IconChevronRight, IconUser, IconShare, IconSync, IconSparkles, IconSettings, IconAnalytics } from './Icons';
import { triggerHaptic } from '../utils/haptics';
import { TurnstileWidget } from './TurnstileWidget';
import { PulseLoader } from './PulseLoader';
import { JoinCodeBoxes, JOIN_CODE_LENGTH } from './JoinCodeBoxes';

const GOOGLE_MARK = (
  <svg viewBox="0 0 24 24" width="20" height="20" className="login-google-icon" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

export const DEFAULT_LANDING_BACKDROP = 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1000&auto=format&fit=crop';

export function LoginScreen({ persona = 'traveler' }: { persona?: 'traveler' | 'admin' }) {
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
  const isLoginRefresh = useTripStore((s) => s.isFeatureEnabled('enableLoginRefresh'));
  // Itinerary Strip is the product default login. Boarding Pass stays in the
  // tree for reference but is never selected here — even if Ops has
  // boardingPassLogin armed (that was shadowing mockup D locally).
  const boardingPassEnabled = false;
  const signInSuperadmin = useAuthStore((s) => s.signInSuperadmin);
  const requestSuperadminPasswordReset = useAuthStore((s) => s.requestSuperadminPasswordReset);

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

  const switchPersona = (next: 'traveler' | 'admin') => {
    const query = searchParams.toString();
    navigate(`${next === 'admin' ? '/ops-login' : '/login'}${query ? `?${query}` : ''}`);
  };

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

  // Light itinerary chrome stays on for traveler + Superadmin so staff login
  // does not flip back to the old dark scenic glass card.
  const wrapMode =
    persona === 'traveler' && boardingPassEnabled
      ? ' boarding-pass-mode'
      : ' itinerary-strip-mode';

  return (
    <div className={`login-screen-wrap${wrapMode}`}>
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
          <div className="login-ambient-mesh" aria-hidden="true" />
          <div className="login-flight-grid" aria-hidden="true" />
        </>
      ) : null}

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
                    switchPersona('admin');
                  }}
                  className="landing-glass-footer-link"
                >
                  Staff ›
                </button>
              </div>
            </main>
          </>
          ) : (
          <div className={`is-shell${isLoginRefresh ? ' is-refresh' : ''}`}>
            {/* Shared full-height shell: hero → brand → mid → dock (traveler + admin) */}
            <div className="is-route-hero" aria-hidden="true">
              <svg className="is-route-svg" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice">
                <defs>
                  <linearGradient id="isSky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E8F6F4" />
                    <stop offset="100%" stopColor="#D2EBE7" />
                  </linearGradient>
                </defs>
                <rect width="360" height="180" fill="url(#isSky)" rx="20" />
                <path d="M0 138 Q60 108 120 122 T240 110 T360 128 L360 180 L0 180 Z" fill="#B7D9D2" opacity="0.9" />
                <path d="M0 148 Q90 128 180 140 T360 132 L360 180 L0 180 Z" fill="#9FCDC4" />
                <path d="M28 138 C70 116 110 148 148 128 C186 110 220 138 262 118 C300 102 330 130 352 120" fill="none" stroke="#C4A882" strokeWidth="7" strokeLinecap="round" strokeDasharray="2 10" />
                <circle cx="56" cy="132" r="8" fill="#0E6B5E" />
                <circle cx="180" cy="124" r="8" fill="#0E6B5E" />
                <circle cx="300" cy="116" r="8" fill="#0E6B5E" />
                <text x="56" y="96" textAnchor="middle" fill="#0E6B5E" fontSize="12" fontWeight="700">Delhi</text>
                <text x="180" y="88" textAnchor="middle" fill="#0E6B5E" fontSize="12" fontWeight="700">Manali</text>
                <text x="300" y="80" textAnchor="middle" fill="#0E6B5E" fontSize="12" fontWeight="700">Shimla</text>
              </svg>
            </div>

            <header className="is-brand">
              <h1 className="is-title">
                <span className="is-title-trip">Trip</span>{' '}
                <span className="is-title-tracker">Tracker</span>
              </h1>
              <p className="is-tagline">Track trips. Split spends. Settle smart.</p>
              <div className="is-title-rule" aria-hidden="true" />
            </header>

            <div className="is-mid">
              {isLoginRefresh ? (
                <ul className="is-benefits" aria-label="What Trip Tracker does">
                  <li className="is-benefit">
                    <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                      <IconWallet size={18} />
                    </span>
                    <span className="is-benefit-text">
                      <strong>Split spends as you go</strong>
                      <span>Log and split in real time, even with no signal</span>
                    </span>
                  </li>
                  <li className="is-benefit">
                    <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                      <IconMembers size={18} />
                    </span>
                    <span className="is-benefit-text">
                      <strong>Settle up cleanly</strong>
                      <span>See who owes whom and close balances</span>
                    </span>
                  </li>
                  <li className="is-benefit">
                    <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                      <IconShare size={18} />
                    </span>
                    <span className="is-benefit-text">
                      <strong>Bring your group</strong>
                      <span>Share a 6-digit join code and everyone stays in sync</span>
                    </span>
                  </li>
                </ul>
              ) : (
                <div className="is-feature-grid" role="list" aria-label="What Trip Tracker does">
                  <div className="is-feature-tile" role="listitem">
                    <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                      <IconMapPin size={18} />
                    </span>
                    <strong>Trip</strong>
                    <span>Plan stops &amp; track the journey</span>
                  </div>
                  <div className="is-feature-tile" role="listitem">
                    <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                      <IconWallet size={18} />
                    </span>
                    <strong>Spend</strong>
                    <span>Log &amp; split in real time</span>
                  </div>
                  <div className="is-feature-tile" role="listitem">
                    <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                      <IconMembers size={18} />
                    </span>
                    <strong>Settle</strong>
                    <span>Close balances cleanly</span>
                  </div>
                  <div className="is-feature-tile" role="listitem">
                    <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                      <IconShare size={18} />
                    </span>
                    <strong>Invite</strong>
                    <span>Share a 6-digit join code</span>
                  </div>
                  <div className="is-feature-tile" role="listitem">
                    <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                      <IconSparkles size={18} />
                    </span>
                    <strong>Offline</strong>
                    <span>Add spends with no signal</span>
                  </div>
                  <div className="is-feature-tile" role="listitem">
                    <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                      <IconSync size={18} />
                    </span>
                    <strong>Sync</strong>
                    <span>Everyone updates instantly</span>
                  </div>
                </div>
              )}
            </div>

            <main className="is-dock">
              {authError && (
                <div role="alert" className="login-alert-banner danger is-alert">
                  <div className="login-alert-header">
                    <IconAlertCircle size={15} />
                    <span>{authError}</span>
                  </div>
                  <div className="login-alert-actions">
                    <button type="button" onClick={clearAuthError} className="login-alert-dismiss-btn">
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {signInsPaused && (
                <div role="alert" className="login-alert-banner warning is-alert">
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
                className="is-btn-google"
                title="Sign in with Google Account"
                data-testid="is-continue-google"
              >
                {GOOGLE_MARK}
                <span>Continue with Google</span>
              </button>

              <p className="is-legal">
                By continuing, you agree to our{' '}
                <Link to="/terms" className="is-legal-link">Terms</Link>
                {' '}&amp;{' '}
                <Link to="/privacy" className="is-legal-link">Privacy Policy</Link>.
              </p>

              {isLoginRefresh && <p className="join-code-label" aria-hidden="true">Have a trip code?</p>}

              <form onSubmit={handleQuickJoinSubmit} className="is-join-row">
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
                {isLoginRefresh ? (
                  <JoinCodeBoxes value={quickJoinCode} onChange={setQuickJoinCode} />
                ) : (
                  <input
                    type="text"
                    placeholder="Enter 6-digit trip code"
                    value={quickJoinCode}
                    onChange={(e) => setQuickJoinCode(e.target.value.toUpperCase())}
                    className="is-join-input"
                    aria-label="Enter 6-digit trip code"
                    maxLength={10}
                    autoComplete="off"
                    spellCheck="false"
                  />
                )}
                <button type="submit" disabled={isLoginRefresh ? quickJoinCode.length < JOIN_CODE_LENGTH : !quickJoinCode.trim()} className="is-join-btn">
                  Join
                </button>
              </form>

              <footer className="is-footer">
                <p className="is-footer-slogan">Plan better. Spend wiser. Travel more.</p>
                {/* Browsers get a quiet link to /ops-login. Native shells keep the button. */}
                {isLoginRefresh && !Capacitor.isNativePlatform() && (
                  <button
                    type="button"
                    onClick={() => switchPersona('admin')}
                    className="is-staff-link"
                    data-testid="is-staff-link"
                    aria-label="Staff sign in"
                  >
                    Staff
                  </button>
                )}
                {Capacitor.isNativePlatform() && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      switchPersona('admin');
                    }}
                    className="is-superadmin-btn"
                    data-testid="is-superadmin"
                  >
                    <IconUser size={14} />
                    <span>Superadmin</span>
                    <IconChevronRight size={14} />
                  </button>
                )}
              </footer>
            </main>
          </div>
          )
        ) : (
          /* Superadmin — same shell as traveler (hero + brand + mid + dock) */
          <div className="is-shell">
            <div className="is-route-hero" aria-hidden="true">
              <svg className="is-route-svg" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice">
                <defs>
                  <linearGradient id="isSkyAdmin" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E8F6F4" />
                    <stop offset="100%" stopColor="#D2EBE7" />
                  </linearGradient>
                </defs>
                <rect width="360" height="180" fill="url(#isSkyAdmin)" rx="20" />
                <path d="M0 138 Q60 108 120 122 T240 110 T360 128 L360 180 L0 180 Z" fill="#B7D9D2" opacity="0.9" />
                <path d="M0 148 Q90 128 180 140 T360 132 L360 180 L0 180 Z" fill="#9FCDC4" />
                <path d="M28 138 C70 116 110 148 148 128 C186 110 220 138 262 118 C300 102 330 130 352 120" fill="none" stroke="#C4A882" strokeWidth="7" strokeLinecap="round" strokeDasharray="2 10" />
                <circle cx="56" cy="132" r="8" fill="#0E6B5E" />
                <circle cx="180" cy="124" r="8" fill="#0E6B5E" />
                <circle cx="300" cy="116" r="8" fill="#0E6B5E" />
                <text x="56" y="96" textAnchor="middle" fill="#0E6B5E" fontSize="12" fontWeight="700">Delhi</text>
                <text x="180" y="88" textAnchor="middle" fill="#0E6B5E" fontSize="12" fontWeight="700">Manali</text>
                <text x="300" y="80" textAnchor="middle" fill="#0E6B5E" fontSize="12" fontWeight="700">Shimla</text>
              </svg>
            </div>

            <header className="is-brand">
              <h1 className="is-title">
                <span className="is-title-trip">Ops</span>{' '}
                <span className="is-title-tracker">Deck</span>
              </h1>
              <p className="is-tagline">Staff credentials required</p>
              <div className="is-title-rule" aria-hidden="true" />
            </header>

            <div className="is-mid is-mid-admin">
              <div className="is-feature-grid is-feature-grid-admin" role="list" aria-label="What Ops Deck does">
                <div className="is-feature-tile" role="listitem">
                  <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                    <IconShield size={18} />
                  </span>
                  <strong>Secure</strong>
                  <span>Encrypted staff access</span>
                </div>
                <div className="is-feature-tile" role="listitem">
                  <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                    <IconUser size={18} />
                  </span>
                  <strong>Roles</strong>
                  <span>Ops only for Superadmins</span>
                </div>
                <div className="is-feature-tile" role="listitem">
                  <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                    <IconLock size={18} />
                  </span>
                  <strong>Audit</strong>
                  <span>Actions leave a trail</span>
                </div>
                <div className="is-feature-tile" role="listitem">
                  <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                    <IconSparkles size={18} />
                  </span>
                  <strong>Flags</strong>
                  <span>Flip features live</span>
                </div>
                <div className="is-feature-tile" role="listitem">
                  <span className="is-feature-icon is-feature-icon-teal" aria-hidden="true">
                    <IconSettings size={18} />
                  </span>
                  <strong>Packs</strong>
                  <span>Ship Core / Trip / Pro</span>
                </div>
                <div className="is-feature-tile" role="listitem">
                  <span className="is-feature-icon is-feature-icon-tan" aria-hidden="true">
                    <IconAnalytics size={18} />
                  </span>
                  <strong>Triage</strong>
                  <span>Fleet health &amp; bugs</span>
                </div>
              </div>

              <div className="is-panel is-panel-compact">
                {adminError && (
                  <div role="alert" className="login-alert-banner danger is-alert">
                    <IconAlertCircle size={14} />
                    <span>{adminError}</span>
                  </div>
                )}

                {adminSuccess && (
                  <div role="alert" className="login-alert-banner success is-alert">
                    <IconCheck size={14} />
                    <span>{adminSuccess}</span>
                  </div>
                )}

                {adminMode === 'login' ? (
                  <form id="is-admin-login-form" onSubmit={handleAdminLoginSubmit} className="is-admin-form">
                    <div className="is-admin-fields">
                      <div className="is-admin-field">
                        <label className="is-admin-label" htmlFor="admin-email">Admin email</label>
                        <input
                          id="admin-email"
                          type="email"
                          required
                          autoComplete="email"
                          className="is-admin-input"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="admin@triptracker.local"
                        />
                      </div>
                      <div className="is-admin-field">
                        <div className="is-admin-label-row">
                          <label className="is-admin-label" htmlFor="admin-password">Password</label>
                          <button
                            type="button"
                            className="is-admin-forgot"
                            onClick={() => {
                              triggerHaptic('light');
                              setAdminError('');
                              setAdminSuccess('');
                              setAdminMode('forgot');
                            }}
                          >
                            Forgot?
                          </button>
                        </div>
                        <input
                          id="admin-password"
                          type="password"
                          required
                          autoComplete="current-password"
                          className="is-admin-input font-mono"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••••••"
                        />
                      </div>
                    </div>

                    {requiresAdminCaptcha && (
                      <TurnstileWidget onVerify={setAdminCaptchaToken} onError={() => setAdminCaptchaToken(undefined)} />
                    )}
                  </form>
                ) : (
                  <form id="is-admin-forgot-form" onSubmit={handleAdminForgotSubmit} className="is-admin-form">
                    <div className="is-admin-field">
                      <label className="is-admin-label" htmlFor="admin-reset-email">Admin email</label>
                      <input
                        id="admin-reset-email"
                        type="email"
                        required
                        autoComplete="email"
                        className="is-admin-input"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@triptracker.local"
                      />
                    </div>
                  </form>
                )}
              </div>
            </div>

            <main className="is-dock">
              {adminMode === 'login' ? (
                <button
                  type="submit"
                  form="is-admin-login-form"
                  className="is-btn-google is-admin-submit"
                  disabled={isSubmittingAdmin || (requiresAdminCaptcha && !adminCaptchaToken)}
                  onClick={() => triggerHaptic('medium')}
                >
                  <IconShield size={16} />
                  <span>{isSubmittingAdmin ? 'Authenticating…' : 'Unlock Ops Deck'}</span>
                </button>
              ) : (
                <div className="is-admin-actions-row">
                  <button
                    type="button"
                    className="is-admin-secondary"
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
                    form="is-admin-forgot-form"
                    className="is-btn-google is-admin-submit"
                    disabled={isSubmittingAdmin}
                    onClick={() => triggerHaptic('medium')}
                  >
                    {isSubmittingAdmin ? 'Sending…' : 'Send reset link'}
                  </button>
                </div>
              )}

              <footer className="is-footer">
                <p className="is-footer-slogan">
                  <IconLock size={12} className="is-footer-lock" />
                  256-bit encrypted · RLS protected
                </p>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    switchPersona('traveler');
                  }}
                  className="is-superadmin-btn"
                >
                  ← Traveler
                </button>
              </footer>
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
