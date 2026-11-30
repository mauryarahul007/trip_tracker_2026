import { useAuthStore } from '../store/authStore';
import { PulseLoader } from './PulseLoader';

/** Global full-screen pulse while login / logout (or other auth busy) is in flight. */
export function AuthBusyOverlay() {
  const authBusyLabel = useAuthStore((s) => s.authBusyLabel);
  if (!authBusyLabel) return null;
  return <PulseLoader overlay label={authBusyLabel} />;
}
