import { isSupabaseConfigured, supabaseConfigCode, supabaseConfigError } from '../services/supabase';

export default function ConfigNotice() {
  if (isSupabaseConfigured) return null;

  const isSecretKeyError = supabaseConfigCode === 'CONFIG_SECRET_KEY';

  return (
    <div
      className={`banner${isSecretKeyError ? ' banner-error' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="banner-content">
        <p>
          <strong>
            {isSecretKeyError
              ? 'Unsafe Supabase key detected'
              : 'Database connection needed'}
          </strong>
        </p>
        {isSecretKeyError ? (
          <p>{supabaseConfigError}</p>
        ) : (
          <p>
            To load live listings and save new reports, copy{' '}
            <span className="banner-code">.env.example</span> to{' '}
            <span className="banner-code">.env</span>, add your project&apos;s{' '}
            <span className="banner-code">VITE_SUPABASE_URL</span> and{' '}
            <span className="banner-code">VITE_SUPABASE_ANON_KEY</span>, run the scripts in{' '}
            <span className="banner-code">supabase/migrations/</span>, and restart the dev
            server.
          </p>
        )}
      </div>
    </div>
  );
}
