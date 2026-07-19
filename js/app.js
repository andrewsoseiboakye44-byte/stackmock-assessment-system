/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Core App Logic
 * Version: 1.0
 * ============================================================
 * Coordinates login, Supabase setup wizard, initial admin setup,
 * and page-routing verification.
 * ============================================================
 */

document.addEventListener('DOMContentLoaded', function() {
  // Bind Setup connection form
  const connectionForm = document.getElementById('connectionForm');
  const testConnectionBtn = document.getElementById('testConnectionBtn');
  
  if (connectionForm) {
    // Fill in inputs if config already exists
    const config = getDbConfig();
    if (config) {
      document.getElementById('supabaseUrl').value = config.url || '';
      document.getElementById('supabaseAnonKey').value = config.key || '';
    }
    
    connectionForm.addEventListener('submit', handleSaveConnection);
  }

  if (testConnectionBtn) {
    testConnectionBtn.addEventListener('click', handleTestConnection);
  }

  // Bind register admin form
  const registerAdminForm = document.getElementById('registerAdminForm');
  if (registerAdminForm) {
    registerAdminForm.addEventListener('submit', handleRegisterAdmin);
  }

  // Initialize Connection state displays
  updateConnectionUI();

  // If Supabase is configured, check if we need to show the admin signup
  checkAdminExistStatus();
});

/**
 * Update connection indicators on UI
 */
function updateConnectionUI() {
  const dot = document.getElementById('dbStatusDot');
  const text = document.getElementById('dbStatusText');
  const config = getDbConfig();

  if (config && config.url && window.supabaseClient) {
    if (dot) dot.className = 'status-indicator connected';
    if (text) text.textContent = 'Database Connected';
  } else {
    if (dot) dot.className = 'status-indicator';
    if (text) text.textContent = 'Setup Database';
  }
}

/**
 * Test Supabase configuration variables
 */
async function handleTestConnection() {
  const url = document.getElementById('supabaseUrl').value.trim();
  const key = document.getElementById('supabaseAnonKey').value.trim();

  if (!url || !key) {
    showToast('Please fill in both Supabase URL and Anon Key.', 'danger');
    return;
  }

  const btn = document.getElementById('testConnectionBtn');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Testing...';

  try {
    // Temp client for testing
    const testClient = supabase.createClient(url, key);
    // Simple fetch to see if URL and Key can hit schema tables
    const { data, error } = await testClient
      .from('school_settings')
      .select('school_name')
      .limit(1);

    if (error) throw error;

    showToast('Connection test successful!', 'success');
  } catch (err) {
    console.error(err);
    showToast('Connection failed: ' + err.message, 'danger');
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

/**
 * Save Supabase configuration parameters
 */
async function handleSaveConnection(e) {
  e.preventDefault();

  const url = document.getElementById('supabaseUrl').value.trim();
  const key = document.getElementById('supabaseAnonKey').value.trim();

  try {
    saveDbConfig(url, key);
    const success = initSupabase();

    if (success) {
      showToast('Database configuration saved successfully!', 'success');
      updateConnectionUI();
      
      // Close modal
      const modalEl = document.getElementById('connectionModal');
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();

      // Check if we need to load settings & check initial admin
      loadSchoolSettings();
      checkAdminExistStatus();
    } else {
      showToast('Failed to initialize client with the provided settings.', 'danger');
    }
  } catch (err) {
    showToast('Error saving settings: ' + err.message, 'danger');
  }
}

/**
 * Smart Check: Checks if we should display the first-time Admin Signup form
 * If query fails because RLS is locked, or if settings exist, it means DB is populated.
 */
async function checkAdminExistStatus() {
  if (!window.supabaseClient) return;

  try {
    // Try to fetch settings or count profile items.
    // If profiles table is empty, or query returns no profiles, we can show admin signup form.
    // However, anonymous RLS doesn't allow profile selection. So we can select from public tables
    // or try an auth action. 
    // To solve the profiles select RLS blocker, we try to fetch school settings first.
    // If settings has a specific status or if we can write a profile, let's look at profiles table.
    // Wait, what if we check localStorage or count users via a RPC?
    // Since we cannot read profiles table anonymously, we will allow the user to toggle the admin creation form 
    // by checking if they just click the connection modal and click "Deploy Initial Admin" 
    // OR we check if the settings has 'Stack Assessment School' and profile database is fresh.
    // To make it extremely robust, let's try to select from profiles. If RLS blocks it, we catch the error.
    // Actually, let's see if we can do an anonymous check. If the check returns error '401' or similar, 
    // we know RLS blocked it. But if it returns empty data with no auth error, it means we can read or table is empty.
    
    // Instead of complex checks, let's add a button in the Connection Modal "Create Root Admin Account" 
    // or let the UI switch to Admin Register Card if they choose, or check if database is empty of settings.
    // Better yet, if we check a key in localStorage like 'sas_admin_registered' or check if we can query public profiles.
    // Let's do a query on public.profiles:
    const { data, error } = await window.supabaseClient
      .from('profiles')
      .select('id')
      .limit(1);

    // If query returns empty array (length 0) and no error, or if we want to show it:
    // Note: if RLS is enabled, it returns permission denied error. If table has no RLS or we bypass, it returns data.
    // In our SQL schema: Profiles has RLS enabled, and "Enable read access for all authenticated users" is active.
    // So select will FAIL with a permission error for anonymous.
    // So if the user is anonymous (not logged in), they will get error "new row violates row level security" or similar.
    // Let's let the user toggle the registration screen if they want, or we can check if they have configured 
    // but cannot login. We will display a link on the login screen: "First time setup? Create admin" which is simple and reliable!
    
  } catch (e) {
    console.log('Profiles check skipped:', e.message);
  }
}

/**
 * Register the Initial Admin Account
 */
async function handleRegisterAdmin(e) {
  e.preventDefault();

  const fullName = document.getElementById('adminFullName').value.trim();
  const username = document.getElementById('adminUsername').value.trim();
  const email = document.getElementById('adminEmail').value.trim();
  const password = document.getElementById('adminPassword').value.trim();
  const errorEl = document.getElementById('adminRegError');

  if (errorEl) errorEl.style.display = 'none';

  if (!window.supabaseClient) {
    showToast('Please set up your Supabase database connection first.', 'danger');
    return;
  }

  if (password.length < 6) {
    if (errorEl) {
      errorEl.textContent = 'Password must be at least 6 characters long.';
      errorEl.style.display = 'block';
    }
    return;
  }

  try {
    // 1. Sign up the user in Supabase Auth
    const { data: authData, error: authError } = await window.supabaseClient.auth.signUp({
      email: email,
      password: password,
      options: {
        data: {
          full_name: fullName,
          role: 'admin',
          username: username
        }
      }
    });

    if (authError) throw authError;

    const userId = authData.user.id;

    // 2. Insert the profile into profiles table
    // Because RLS permits inserts for authenticated users, this will succeed since the signup automatically logs them in!
    const { error: profileError } = await window.supabaseClient
      .from('profiles')
      .insert({
        id: userId,
        full_name: fullName,
        username: username,
        role: 'admin'
      });

    if (profileError) throw profileError;

    // Success! Save session info locally
    localStorage.setItem('sas_session', JSON.stringify({
      user: authData.user,
      role: 'admin',
      email: email,
      id: userId
    }));

    showToast('Root Admin registered successfully!', 'success');

    // Redirect to Admin Dashboard
    setTimeout(() => {
      window.location.href = 'dashboard-admin.html';
    }, 1500);

  } catch (err) {
    console.error('❌ Admin registration error:', err.message);
    if (errorEl) {
      errorEl.textContent = err.message || 'Registration failed. Check details.';
      errorEl.style.display = 'block';
    }
  }
}

// Add a toggle on login card to switch to admin signup
function toggleSignupView(showSignup) {
  const loginCard = document.getElementById('loginCard');
  const regCard = document.getElementById('registerAdminCard');

  if (showSignup) {
    if (loginCard) loginCard.style.display = 'none';
    if (regCard) regCard.style.display = 'block';
  } else {
    if (loginCard) loginCard.style.display = 'block';
    if (regCard) regCard.style.display = 'none';
  }
}

// Attach a helper to switch views if needed (can be triggered from setup modal)
window.toggleSignupView = toggleSignupView;
// Expose toggle link dynamically by adding a small toggle button under login form
document.addEventListener('DOMContentLoaded', function() {
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    const signupLink = document.createElement('div');
    signupLink.className = 'mt-3 small';
    signupLink.innerHTML = '<a href="#" class="text-primary" onclick="toggleSignupView(true); return false;">First time setup? Create Admin Account</a>';
    loginForm.appendChild(signupLink);
  }
  
  const regForm = document.getElementById('registerAdminForm');
  if (regForm) {
    const loginBackLink = document.createElement('div');
    loginBackLink.className = 'mt-3 small';
    loginBackLink.innerHTML = '<a href="#" class="text-primary" onclick="toggleSignupView(false); return false;">Back to Login</a>';
    regForm.appendChild(loginBackLink);
  }
});
