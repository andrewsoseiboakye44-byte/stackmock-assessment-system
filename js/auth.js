/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Authentication Module
 * Version: 1.0
 * ============================================================
 * Handles user login, logout, session management, and
 * role-based redirection.
 * ============================================================
 */

// ============================================================
// CONSTANTS
// ============================================================

const AUTH_KEY = 'sas_session';
const ADMIN_EMAIL_DOMAIN = '@stackweb.com'; // Optional: For detecting admin

// ============================================================
// DOM REFERENCES
// ============================================================

let loginForm, emailInput, passwordInput, loginBtn, errorMsg, loadingSpinner;

// ============================================================
// INITIALIZE AUTH ON PAGE LOAD
// ============================================================

document.addEventListener('DOMContentLoaded', function() {
  // Set up DOM references
  loginForm = document.getElementById('loginForm');
  emailInput = document.getElementById('email');
  passwordInput = document.getElementById('password');
  loginBtn = document.getElementById('loginBtn');
  errorMsg = document.getElementById('errorMsg');
  loadingSpinner = document.getElementById('loadingSpinner');

  // Check if user is already logged in
  checkSession();

  // Attach login event listener
  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);
  }

  // Attach logout event listeners
  document.querySelectorAll('[data-logout]').forEach(btn => {
    btn.addEventListener('click', handleLogout);
  });

  // Attach enter key support
  if (passwordInput) {
    passwordInput.addEventListener('keypress', function(e) {
      if (e.key === 'Enter' && loginForm) {
        loginForm.dispatchEvent(new Event('submit'));
      }
    });
  }

  // Load school settings for login page
  if (window.location.pathname.includes('index.html') || window.location.pathname === '/' || window.location.pathname === '') {
    loadSchoolSettings();
  }

  console.log('✅ SAS: Auth module initialized.');
});

// ============================================================
// SESSION MANAGEMENT
// ============================================================

/**
 * Check if user has an active session
 * @returns {Promise<boolean>} True if session exists
 */
async function checkSession() {
  if (!window.supabaseClient) {
    console.warn('ℹ️ SAS: Supabase client is not initialized yet. Skipping session check.');
    return false;
  }
  try {
    const { data: { session }, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (session) {
      // User is logged in - store session info
      const role = session.user.user_metadata?.role || 'teacher';
      
      localStorage.setItem(AUTH_KEY, JSON.stringify({
        user: session.user,
        role: role,
        email: session.user.email,
        id: session.user.id
      }));

      // Redirect to appropriate dashboard ONLY if on the login page
      const onLoginPage = window.location.pathname.includes('index.html') || 
                          window.location.pathname === '/' || 
                          window.location.pathname === '' ||
                          window.location.pathname.endsWith('/');
      if (onLoginPage) {
        redirectToDashboard(role);
      }
      return true;
    }

    // No session - clear any stale data
    localStorage.removeItem(AUTH_KEY);
    return false;

  } catch (error) {
    console.error('❌ Session check error:', error.message);
    localStorage.removeItem(AUTH_KEY);
    return false;
  }
}

/**
 * Get current user from localStorage
 * @returns {Object|null} User object or null
 */
function getCurrentUser() {
  try {
    const session = localStorage.getItem(AUTH_KEY);
    if (session) {
      return JSON.parse(session);
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Check if current user is admin
 * @returns {boolean} True if admin
 */
function isAdmin() {
  const user = getCurrentUser();
  return user && user.role === 'admin';
}

/**
 * Check if current user is teacher
 * @returns {boolean} True if teacher
 */
function isTeacher() {
  const user = getCurrentUser();
  return user && user.role === 'teacher';
}

/**
 * Get current user's ID
 * @returns {string|null} User ID or null
 */
function getCurrentUserId() {
  const user = getCurrentUser();
  return user ? user.id : null;
}

/**
 * Get current user's email
 * @returns {string|null} User email or null
 */
function getCurrentUserEmail() {
  const user = getCurrentUser();
  return user ? user.email : null;
}

// ============================================================
// LOGIN HANDLER
// ============================================================

/**
 * Handle login form submission
 * @param {Event} e - Form submit event
 */
async function handleLogin(e) {
  e.preventDefault();

  if (!window.supabaseClient) {
    showError('Database connection is not configured. Please click the "Connection Setup" button in the upper-right corner to configure your Supabase URL and Anon Key.');
    return;
  }

  // Get form values
  const email = emailInput?.value?.trim();
  const password = passwordInput?.value?.trim();

  // Validate inputs
  if (!email || !password) {
    showError('Please enter both email and password.');
    return;
  }

  // Show loading state
  setLoading(true);

  try {
    // Attempt login with Supabase
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) {
      // Handle specific error cases
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('Invalid email or password. Please try again.');
      } else if (error.message.includes('Email not confirmed')) {
        throw new Error('Please verify your email address before logging in.');
      } else {
        throw error;
      }
    }

    // Login successful
    hideError();
    const role = data.user.user_metadata?.role || 'teacher';

    // Store session info in localStorage
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      user: data.user,
      role: role,
      email: data.user.email,
      id: data.user.id
    }));

    // Redirect to appropriate dashboard
    redirectToDashboard(role);

  } catch (error) {
    console.error('❌ Login error:', error.message);
    showError(error.message || 'Login failed. Please try again.');
    setLoading(false);
  }
}

// ============================================================
// LOGOUT HANDLER
// ============================================================

/**
 * Handle logout
 * @param {Event} e - Click event
 */
async function handleLogout(e) {
  e.preventDefault();

  try {
    // Clear local storage first regardless
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.clear();

    // Call Supabase signOut only if client is available
    if (window.supabaseClient) {
      const { error } = await supabaseClient.auth.signOut();
      if (error) console.warn('⚠️ Supabase signOut error (non-critical):', error.message);
    }

    // Redirect to login page
    window.location.href = 'index.html';

  } catch (error) {
    console.error('❌ Logout error:', error.message);
    // Force redirect even on error
    localStorage.removeItem(AUTH_KEY);
    window.location.href = 'index.html';
  }
}

// ============================================================
// NAVIGATION & REDIRECTION
// ============================================================

/**
 * Redirect user to appropriate dashboard based on role
 * @param {string} role - User role ('admin' or 'teacher')
 */
function redirectToDashboard(role) {
  const basePath = window.location.pathname.split('/').slice(0, -1).join('/') || '.';

  if (role === 'admin') {
    window.location.href = `${basePath}/dashboard-admin.html`;
  } else {
    window.location.href = `${basePath}/dashboard-teacher.html`;
  }
}

/**
 * Require authentication for protected pages
 * @returns {Promise<boolean>} True if authenticated
 */
async function requireAuth() {
  const hasSession = await checkSession();
  if (!hasSession && !window.location.pathname.includes('index.html')) {
    window.location.href = 'index.html';
    return false;
  }
  return hasSession;
}

/**
 * Require admin role for admin-only pages
 * @returns {Promise<boolean>} True if admin
 */
async function requireAdmin() {
  await requireAuth();
  const user = getCurrentUser();
  if (!user || user.role !== 'admin') {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

/**
 * Require teacher role for teacher-only pages
 * @returns {Promise<boolean>} True if teacher
 */
async function requireTeacher() {
  await requireAuth();
  const user = getCurrentUser();
  if (!user || user.role !== 'teacher') {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

// ============================================================
// UI HELPERS
// ============================================================

/**
 * Show error message
 * @param {string} message - Error message to display
 */
function showError(message) {
  if (errorMsg) {
    // Support both old (textContent) and new (span#errorMsgText) designs
    const span = document.getElementById('errorMsgText');
    if (span) {
      span.textContent = message;
      errorMsg.classList.add('show');
      errorMsg.style.display = ''; // let CSS handle via .show class
    } else {
      errorMsg.textContent = message;
      errorMsg.style.display = 'block';
    }
    // Auto-hide after 6 seconds
    clearTimeout(window.errorTimeout);
    window.errorTimeout = setTimeout(() => { hideError(); }, 6000);
  }
}

/**
 * Hide error message
 */
function hideError() {
  if (errorMsg) {
    errorMsg.classList.remove('show');
    errorMsg.style.display = 'none';
  }
  clearTimeout(window.errorTimeout);
}

/**
 * Set loading state for login button
 * @param {boolean} loading - True if loading
 */
function setLoading(loading) {
  if (loginBtn) {
    loginBtn.disabled = loading;
    loginBtn.innerHTML = loading
      ? '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Logging in...'
      : 'Login';
  }

  if (loadingSpinner) {
    loadingSpinner.style.display = loading ? 'block' : 'none';
  }
}

// ============================================================
// SCHOOL SETTINGS (Login Page)
// ============================================================

/**
 * Load school settings for login page
 */
async function loadSchoolSettings() {
  if (!window.supabaseClient) return;
  try {
    const { data, error } = await supabaseClient
      .from('school_settings')
      .select('*')
      .limit(1)
      .single();

    if (error) {
      // No settings found - use defaults
      console.log('ℹ️ No school settings found. Using defaults.');
      return;
    }

    if (data) {
      // Update school name on login page
      const schoolNameDisplay = document.getElementById('schoolNameDisplay');
      if (schoolNameDisplay && data.school_name) {
        schoolNameDisplay.textContent = data.school_name;
      }

      // Update school logo on login page
      if (data.logo_url) {
        const logoImg = document.querySelector('.logo img');
        if (logoImg) {
          logoImg.src = data.logo_url;
          logoImg.style.display = 'block';
        }
      }
    }
  } catch (error) {
    console.error('❌ Error loading school settings:', error.message);
  }
}

// ============================================================
// HEADER UPDATES
// ============================================================

/**
 * Update header with school name and user info
 * Called from dashboard pages
 */
async function updateHeader() {
  try {
    // Get current user and update name display
    const user = getCurrentUser();
    if (user) {
      const nameEl = document.getElementById('adminNameHeader') || document.getElementById('teacherNameHeader');
      if (nameEl) {
        const fullName = user.user?.user_metadata?.full_name;
        nameEl.textContent = fullName || user.email || 'User';
      }

      // Update avatar initials
      const avatarEl = document.getElementById('adminAvatar') || document.getElementById('teacherAvatar');
      if (avatarEl) {
        const name = user.user?.user_metadata?.full_name || user.email || 'U';
        avatarEl.textContent = name.charAt(0).toUpperCase();
      }
    }

    // Guard: only fetch school settings if Supabase is ready
    if (!window.supabaseClient) return;

    const { data, error } = await supabaseClient
      .from('school_settings')
      .select('school_name')
      .limit(1)
      .single();

    if (!error && data && data.school_name) {
      document.querySelectorAll('#schoolNameHeader, #schoolNameDisplay').forEach(el => {
        el.textContent = data.school_name;
      });
    }

  } catch (error) {
    console.error('❌ Error updating header:', error.message);
  }
}

// ============================================================
// EXPOSE FUNCTIONS GLOBALLY
// ============================================================

window.getCurrentUser = getCurrentUser;
window.isAdmin = isAdmin;
window.isTeacher = isTeacher;
window.getCurrentUserId = getCurrentUserId;
window.getCurrentUserEmail = getCurrentUserEmail;
window.requireAuth = requireAuth;
window.requireAdmin = requireAdmin;
window.requireTeacher = requireTeacher;
window.updateHeader = updateHeader;
window.handleLogout = handleLogout;
window.checkSession = checkSession;

console.log('✅ SAS: Auth module loaded successfully.');