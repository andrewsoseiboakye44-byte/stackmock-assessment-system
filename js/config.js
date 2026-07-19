/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Supabase Configuration
 * Version: 2.0
 * ============================================================
 * Supabase credentials are baked in at deploy time.
 * The anon (public) key is safe to expose in frontend code —
 * security is enforced by Supabase Row Level Security (RLS).
 *
 * Users no longer need to run any connection setup.
 * ============================================================
 */

// ── Hardcoded project credentials ────────────────────────────
const _DEFAULT_URL = 'https://vokwmgccjjfgbohtwsec.supabase.co';
const _DEFAULT_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZva3dtZ2NjampmZ2JvaHR3c2VjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMyMDkxMzMsImV4cCI6MjA5ODc4NTEzM30.kcY1I0eU1OkPmQrURN27xKXZlYtJJjHLk6oi0YRbMng';

const DB_CONFIG_KEY = 'sas_supabase_config';

let supabaseClient = null;

/**
 * Get config — uses hardcoded defaults, localStorage only used
 * for developer overrides (optional).
 */
function getDbConfig() {
  try {
    const stored = localStorage.getItem(DB_CONFIG_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Only use stored values if they look valid
      if (parsed && parsed.url && parsed.key &&
          parsed.url.startsWith('https://') &&
          parsed.key.startsWith('eyJ')) {
        return parsed;
      }
    }
  } catch (e) {
    // Ignore localStorage errors — fall through to defaults
  }
  // Always fall back to hardcoded project credentials
  return { url: _DEFAULT_URL, key: _DEFAULT_KEY };
}

/**
 * Save Supabase config override to localStorage
 * (only needed for developers switching projects)
 */
function saveDbConfig(url, key) {
  localStorage.setItem(DB_CONFIG_KEY, JSON.stringify({ url, key }));
}

/**
 * Clear any stored override and revert to hardcoded defaults
 */
function clearDbConfig() {
  localStorage.removeItem(DB_CONFIG_KEY);
  supabaseClient = null;
}

/**
 * Initialize Supabase Client
 * @returns {boolean} True if successfully initialized
 */
function initSupabase() {
  const config = getDbConfig();
  if (config && config.url && config.key) {
    try {
      if (typeof supabase !== 'undefined') {
        supabaseClient = supabase.createClient(config.url, config.key);
        console.log('✅ SAS: Supabase client initialized.');
        return true;
      } else {
        console.error('❌ SAS: Supabase CDN SDK is not loaded on this page.');
      }
    } catch (err) {
      console.error('❌ SAS: Error during Supabase client creation:', err.message);
    }
  }
  return false;
}

// Auto-run initialization on script parse
initSupabase();

// Export globals
window.getDbConfig   = getDbConfig;
window.saveDbConfig  = saveDbConfig;
window.clearDbConfig = clearDbConfig;
window.initSupabase  = initSupabase;

// Use getter/setter to expose dynamically and allow run-time reinitialization
Object.defineProperty(window, 'supabaseClient', {
  get: function() { return supabaseClient; },
  set: function(val) { supabaseClient = val; },
  configurable: true
});
