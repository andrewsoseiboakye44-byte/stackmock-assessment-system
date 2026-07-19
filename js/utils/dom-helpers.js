/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - DOM & UI Helpers
 * Version: 2.0
 * ============================================================
 * Provides toast notifications, modal controls, loaders, and
 * mobile layout sidebar toggles.
 * ============================================================
 */

/**
 * Show a floating toast notification in the bottom right corner
 * @param {string} message - HTML or plain text message
 * @param {string} type - Toast type: 'success', 'danger', 'warning', 'info' (default)
 * @param {number} duration - Time to display in ms (default: 5000)
 */
function showToast(message, type = 'info', duration = 5000) {
  // Ensure container exists
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    document.body.appendChild(container);
  }

  // Create toast element
  const toast = document.createElement('div');
  toast.className = `custom-toast ${type}`;
  
  // Set icons based on type
  const iconMap = {
    success: 'fa-check-circle',
    danger: 'fa-exclamation-circle',
    warning: 'fa-exclamation-triangle',
    info: 'fa-info-circle'
  };
  const iconClass = iconMap[type] || 'fa-info-circle';

  toast.innerHTML = `
    <i class="fas ${iconClass}" style="margin-top:2px; flex-shrink:0;"></i>
    <div class="toast-message-content flex-grow-1">${message}</div>
    <button class="toast-close-btn" onclick="this.parentElement.remove()" aria-label="Close">&times;</button>
  `;

  // Append toast
  container.appendChild(toast);

  // Auto-remove after duration
  const timer = setTimeout(() => {
    if (toast.parentElement) {
      toast.style.animation = 'slideIn 0.25s ease reverse forwards';
      setTimeout(() => toast.remove(), 250);
    }
  }, duration);

  // Store timer in element if needed
  toast.dataset.timerId = timer;
}

/**
 * Show loader overlay on a specific element or full screen
 * @param {string} overlayId - Element ID (default shows global loader)
 */
function showLoader(overlayId = 'loadingOverlay') {
  const loader = document.getElementById(overlayId);
  if (loader) {
    loader.style.display = 'flex';
  }
}

/**
 * Hide loader overlay
 * @param {string} overlayId - Element ID
 */
function hideLoader(overlayId = 'loadingOverlay') {
  const loader = document.getElementById(overlayId);
  if (loader) {
    loader.style.display = 'none';
  }
}

/**
 * Setup mobile navigation toggling with proper overlay
 */
function setupMobileSidebar() {
  // Create toggle button using fixed positioning (not absolute) — fixed in CSS
  const toggleBtn = document.createElement('button');
  toggleBtn.className = 'mobile-toggle';
  toggleBtn.setAttribute('aria-label', 'Toggle navigation menu');
  toggleBtn.innerHTML = '<i class="fas fa-bars"></i>';
  document.body.appendChild(toggleBtn);

  // Create overlay backdrop for closing sidebar on outside click
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  overlay.id = 'sidebarOverlay';
  document.body.appendChild(overlay);

  const sidebar = document.querySelector('.sidebar');

  function openSidebar() {
    if (sidebar) sidebar.classList.add('show');
    overlay.classList.add('show');
    toggleBtn.innerHTML = '<i class="fas fa-times"></i>';
    toggleBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }

  function closeSidebar() {
    if (sidebar) sidebar.classList.remove('show');
    overlay.classList.remove('show');
    toggleBtn.innerHTML = '<i class="fas fa-bars"></i>';
    toggleBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  toggleBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    if (sidebar && sidebar.classList.contains('show')) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  // Close on overlay click
  overlay.addEventListener('click', closeSidebar);

  // Close on sidebar link click (for smooth navigation feel on mobile)
  if (sidebar) {
    sidebar.querySelectorAll('.sidebar-link').forEach(link => {
      link.addEventListener('click', () => {
        closeSidebar();
      });
    });
  }
}

// Auto-initialize mobile sidebar toggle if sidebar element is present on DOM load
document.addEventListener('DOMContentLoaded', function() {
  if (document.querySelector('.sidebar')) {
    setupMobileSidebar();
  }
});

// Export functions to global scope
window.showToast = showToast;
window.showLoader = showLoader;
window.hideLoader = hideLoader;
window.setupMobileSidebar = setupMobileSidebar;

console.log('✅ SAS: DOM helpers loaded.');
