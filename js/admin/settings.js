/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - School Settings
 * Version: 1.0
 * ============================================================
 * Handles modifying global school settings (name, logo url) and
 * connection configuration resets.
 * ============================================================
 */

let settingsRecordId = null;

document.addEventListener('DOMContentLoaded', function() {
  requireAdmin().then(() => {
    loadSettings();
    updateHeader();

    // Bind form submit listener
    const settingsForm = document.getElementById('settingsForm');
    if (settingsForm) {
      settingsForm.addEventListener('submit', handleSaveSettings);
    }

    // Reset database config button
    const resetConfigBtn = document.getElementById('resetConfigBtn');
    if (resetConfigBtn) {
      resetConfigBtn.addEventListener('click', handleResetDbConfig);
    }
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Load global school settings
 */
async function loadSettings() {
  try {
    const { data, error } = await supabaseClient
      .from('school_settings')
      .select('*')
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error; // PGRST116 is empty row code
    }

    if (data) {
      settingsRecordId = data.id;
      document.getElementById('schoolNameInput').value = data.school_name || '';
      document.getElementById('logoUrlInput').value = data.logo_url || '';
      
      // Update preview logo
      updateLogoPreview(data.logo_url);
    }
  } catch (error) {
    console.error('❌ Error loading settings:', error.message);
    showToast('Error loading school settings: ' + error.message, 'danger');
  }
}

/**
 * Update logo image preview
 */
function updateLogoPreview(url) {
  const previewImg = document.getElementById('previewLogoImg');
  const previewPlaceholder = document.getElementById('previewPlaceholder');

  if (url) {
    if (previewImg) {
      previewImg.src = url;
      previewImg.style.display = 'block';
    }
    if (previewPlaceholder) previewPlaceholder.style.display = 'none';
  } else {
    if (previewImg) previewImg.style.display = 'none';
    if (previewPlaceholder) previewPlaceholder.style.display = 'block';
  }
}

// Live preview when logo input changes
document.addEventListener('DOMContentLoaded', function() {
  const logoInput = document.getElementById('logoUrlInput');
  if (logoInput) {
    logoInput.addEventListener('input', function() {
      updateLogoPreview(logoInput.value.trim());
    });
  }
});

/**
 * Save updated school settings
 */
async function handleSaveSettings(e) {
  e.preventDefault();

  const name = document.getElementById('schoolNameInput').value.trim();
  const logo = document.getElementById('logoUrlInput').value.trim();

  if (!name) {
    showToast('School name cannot be empty.', 'danger');
    return;
  }

  const btn = document.getElementById('saveSettingsBtn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  try {
    let resultError;

    if (settingsRecordId) {
      // Update existing settings
      const { error } = await supabaseClient
        .from('school_settings')
        .update({
          school_name: name,
          logo_url: logo,
          updated_at: new Date()
        })
        .eq('id', settingsRecordId);
      resultError = error;
    } else {
      // Create settings record if somehow missing
      const { data, error } = await supabaseClient
        .from('school_settings')
        .insert({
          school_name: name,
          logo_url: logo
        })
        .select()
        .single();
      
      if (data) settingsRecordId = data.id;
      resultError = error;
    }

    if (resultError) throw resultError;

    showToast('School settings updated successfully!', 'success');
    
    // Refresh page header layouts
    updateHeader();

  } catch (error) {
    console.error('❌ Error saving settings:', error.message);
    showToast('Error saving settings: ' + error.message, 'danger');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save Settings';
  }
}

/**
 * Reset local database configurations (for migration or re-setting)
 */
function handleResetDbConfig() {
  if (confirm('Warning: This clears the saved Supabase connection URL and Anon Key from this browser. You will be redirected to the login page to setup a new database connection. Proceed?')) {
    clearDbConfig();
    localStorage.removeItem('sas_session');
    showToast('Database configuration cleared.', 'info');
    setTimeout(() => {
      window.location.href = 'index.html';
    }, 1000);
  }
}
