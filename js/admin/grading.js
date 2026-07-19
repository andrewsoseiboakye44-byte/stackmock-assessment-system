/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Grading System Manager
 * Version: 1.0
 * ============================================================
 * Handles CRUD operations for grading scales.
 * ============================================================
 */

let allRules = [];

document.addEventListener('DOMContentLoaded', function() {
  requireAdmin().then(() => {
    loadGradingRules();
    updateHeader();

    // Bind form submit listeners
    const addRuleForm = document.getElementById('addRuleForm');
    if (addRuleForm) {
      addRuleForm.addEventListener('submit', handleAddRule);
    }

    const editRuleForm = document.getElementById('editRuleForm');
    if (editRuleForm) {
      editRuleForm.addEventListener('submit', handleEditRule);
    }
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Load grading rules from Supabase and render in respective tabs
 */
async function loadGradingRules() {
  const loadingEl = document.getElementById('loadingGrading');
  const subjectBody = document.getElementById('subjectGradingBody');
  const averageBody = document.getElementById('averageGradingBody');

  try {
    if (loadingEl) loadingEl.style.display = 'block';
    if (subjectBody) subjectBody.innerHTML = '';
    if (averageBody) averageBody.innerHTML = '';

    const { data, error } = await supabaseClient
      .from('grading_system')
      .select('*')
      .order('lower_bound', { ascending: false });

    if (error) throw error;

    allRules = data || [];

    // Filter rules
    const subjectRules = allRules.filter(r => r.grade_type === 'subject');
    const averageRules = allRules.filter(r => r.grade_type === 'average');

    // Render Subject scale
    if (subjectBody) {
      if (subjectRules.length === 0) {
        subjectBody.innerHTML = `<tr><td colspan="6" class="empty-state-cell"><span class="empty-icon"><i class="fas fa-sliders-h"></i></span><p>No subject grading scales registered.</p></td></tr>`;
      } else {
      subjectBody.innerHTML = subjectRules.map((rule, idx) => {
          const gradeKey = rule.grade.toLowerCase().replace(/[^a-z0-9]/g, '');
          const gradeClass = ['a1','b2','b3','c4','c5','c6','d7','e8','f9'].includes(gradeKey) ? gradeKey : '';
          return `
          <tr>
            <td data-label="#">${idx + 1}</td>
            <td data-label="Grade">
              <span class="grade-badge ${gradeClass}">${rule.grade}</span>
            </td>
            <td data-label="Score Range"><code>${rule.lower_bound}% – ${rule.upper_bound}%</code></td>
            <td data-label="Remark">${rule.remark}</td>
            <td data-label="Status"><span class="badge ${rule.is_active ? 'badge-success' : 'badge-light'}">${rule.is_active ? 'Active' : 'Inactive'}</span></td>
            <td class="actions-cell">
              <div class="table-actions">
                <button class="btn btn-sm btn-outline-secondary" title="Edit Rule" onclick="openEditModal('${rule.id}')">
                  <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" title="Delete Rule" onclick="deleteRule('${rule.id}', '${rule.grade}')">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </td>
          </tr>
        `}).join('');
      }
    }

    // Render Average scale
    if (averageBody) {
      if (averageRules.length === 0) {
        averageBody.innerHTML = `<tr><td colspan="6" class="empty-state-cell"><span class="empty-icon"><i class="fas fa-chart-bar"></i></span><p>No average performance tiers registered.</p></td></tr>`;
      } else {
        averageBody.innerHTML = averageRules.map((rule, idx) => `
          <tr>
            <td data-label="#">${idx + 1}</td>
            <td data-label="Performance Tier"><strong>${rule.grade}</strong></td>
            <td data-label="Avg Range"><code>${rule.lower_bound}% – ${rule.upper_bound}%</code></td>
            <td data-label="Remark">${rule.remark}</td>
            <td data-label="Status"><span class="badge ${rule.is_active ? 'badge-success' : 'badge-light'}">${rule.is_active ? 'Active' : 'Inactive'}</span></td>
            <td class="actions-cell">
              <div class="table-actions">
                <button class="btn btn-sm btn-outline-secondary" title="Edit Rule" onclick="openEditModal('${rule.id}')">
                  <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" title="Delete Rule" onclick="deleteRule('${rule.id}', '${rule.grade.replace(/'/g, "\\'") }')">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </td>
          </tr>
        `).join('');
      }
    }

  } catch (error) {
    console.error('❌ Error loading grading rules:', error.message);
    showToast('Error loading grading rules: ' + error.message, 'danger');
  } finally {
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

/**
 * Handle add rule submit
 */
async function handleAddRule(e) {
  e.preventDefault();
  const grade = document.getElementById('ruleGrade').value.trim();
  const lower = parseInt(document.getElementById('ruleLowerBound').value);
  const upper = parseInt(document.getElementById('ruleUpperBound').value);
  const remark = document.getElementById('ruleRemark').value.trim();
  const type = document.getElementById('ruleType').value;
  const isActive = document.getElementById('ruleIsActive').checked;

  // Validation checks
  if (lower < 0 || lower > 100 || upper < 0 || upper > 100) {
    showToast('Bounds must be between 0 and 100.', 'danger');
    return;
  }
  if (lower > upper) {
    showToast('Lower bound cannot be greater than upper bound.', 'danger');
    return;
  }

  try {
    // Insert into Supabase
    const { error } = await supabaseClient
      .from('grading_system')
      .insert({
        grade,
        lower_bound: lower,
        upper_bound: upper,
        remark,
        grade_type: type,
        is_active: isActive
      });

    if (error) throw error;

    document.getElementById('addRuleForm').reset();
    const modal = bootstrap.Modal.getInstance(document.getElementById('addRuleModal'));
    if (modal) modal.hide();

    showToast(`Grading rule "${grade}" created successfully!`, 'success');
    loadGradingRules();

  } catch (error) {
    console.error('❌ Error adding grading rule:', error.message);
    showToast('Error adding grading rule: ' + error.message, 'danger');
  }
}

/**
 * Open edit rule modal
 */
function openEditModal(id) {
  const rule = allRules.find(r => r.id === id);
  if (!rule) return;

  document.getElementById('editRuleId').value = rule.id;
  document.getElementById('editRuleGrade').value = rule.grade;
  document.getElementById('editRuleLowerBound').value = rule.lower_bound;
  document.getElementById('editRuleUpperBound').value = rule.upper_bound;
  document.getElementById('editRuleRemark').value = rule.remark;
  document.getElementById('editRuleType').value = rule.grade_type;
  document.getElementById('editRuleIsActive').checked = rule.is_active;

  const modal = new bootstrap.Modal(document.getElementById('editRuleModal'));
  modal.show();
}

/**
 * Edit rule bounds or labels
 */
async function handleEditRule(e) {
  e.preventDefault();
  const id = document.getElementById('editRuleId').value;
  const grade = document.getElementById('editRuleGrade').value.trim();
  const lower = parseInt(document.getElementById('editRuleLowerBound').value);
  const upper = parseInt(document.getElementById('editRuleUpperBound').value);
  const remark = document.getElementById('editRuleRemark').value.trim();
  const type = document.getElementById('editRuleType').value;
  const isActive = document.getElementById('editRuleIsActive').checked;

  if (lower < 0 || lower > 100 || upper < 0 || upper > 100) {
    showToast('Bounds must be between 0 and 100.', 'danger');
    return;
  }
  if (lower > upper) {
    showToast('Lower bound cannot be greater than upper bound.', 'danger');
    return;
  }

  try {
    const { error } = await supabaseClient
      .from('grading_system')
      .update({
        grade,
        lower_bound: lower,
        upper_bound: upper,
        remark,
        grade_type: type,
        is_active: isActive
      })
      .eq('id', id);

    if (error) throw error;

    const modal = bootstrap.Modal.getInstance(document.getElementById('editRuleModal'));
    if (modal) modal.hide();

    showToast(`Grading rule updated successfully!`, 'success');
    loadGradingRules();

  } catch (error) {
    console.error('❌ Error updating grading rule:', error.message);
    showToast('Error updating rule: ' + error.message, 'danger');
  }
}

/**
 * Delete a rule
 */
async function deleteRule(id, grade) {
  if (!confirm(`Are you sure you want to delete the grading tier "${grade}"?`)) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from('grading_system')
      .delete()
      .eq('id', id);

    if (error) throw error;

    showToast(`Rule "${grade}" deleted successfully.`, 'success');
    loadGradingRules();

  } catch (error) {
    console.error('❌ Error deleting rule:', error.message);
    showToast('Error deleting rule: ' + error.message, 'danger');
  }
}

// Export to global scope
window.openEditModal = openEditModal;
window.deleteRule = deleteRule;
