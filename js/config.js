/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Supabase Configuration
 * Version: 1.0
 * ============================================================
 * Handles Supabase client initialization from localStorage
 * or environment variables.
 * ============================================================
 */

const DB_CONFIG_KEY = 'sas_supabase_config';

let supabaseClient = null;

/**
 * Get the current Supabase config from localStorage
 * @returns {Object|null} Configuration object or null
 */
function getDbConfig() {
  try {
    const config = localStorage.getItem(DB_CONFIG_KEY);
    if (config) {
      return JSON.parse(config);
    }
  } catch (e) {
    console.error('❌ Error reading db config from localStorage:', e);
  }
  return null;
}

/**
 * Save Supabase config to localStorage
 * @param {string} url - Supabase URL
 * @param {string} key - Supabase Anon Key
 */
function saveDbConfig(url, key) {
  localStorage.setItem(DB_CONFIG_KEY, JSON.stringify({ url, key }));
}

/**
 * Clear Supabase config from localStorage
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
  } else {
    console.warn('ℹ️ SAS: Supabase configuration is missing. Setup required.');
  }
  return false;
}

// Auto-run initialization on script parse
initSupabase();

// Export globals
window.getDbConfig = getDbConfig;
window.saveDbConfig = saveDbConfig;
window.clearDbConfig = clearDbConfig;
window.initSupabase = initSupabase;

// Use getter/setter to expose dynamically and allow run-time reinitialization
Object.defineProperty(window, 'supabaseClient', {
  get: function() {
    return supabaseClient;
  },
  set: function(val) {
    supabaseClient = val;
  },
  configurable: true
});
