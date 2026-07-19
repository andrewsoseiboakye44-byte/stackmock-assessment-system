/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Data Formatting Utilities
 * Version: 1.0
 * ============================================================
 * Handles dates, numeric rounding, and local fallbacks for
 * grading criteria.
 * ============================================================
 */

/**
 * Format a Date object or date string to a user-friendly format: DD-MMM-YYYY
 * @param {string|Date} dateVal - Date representation
 * @returns {string} Formatted date
 */
function formatDate(dateVal) {
  if (!dateVal) return 'N/A';

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // If value is a plain date string (YYYY-MM-DD), parse parts directly to avoid
  // UTC-to-local timezone shift that can cause off-by-one day errors.
  if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateVal.trim())) {
    const parts = dateVal.trim().split('-');
    const year  = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    const day   = parseInt(parts[2], 10);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return 'N/A';
    return `${String(day).padStart(2, '0')}-${months[month]}-${year}`;
  }

  // For full ISO datetime strings or Date objects, use local methods
  const date = new Date(dateVal);
  if (isNaN(date.getTime())) return 'N/A';
  const day   = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()];
  const year  = date.getFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Safe numeric parsing and rounding to exactly 1 decimal place
 * @param {any} value - Value to format
 * @returns {number|string} Rounded value to 1 decimal place or N/A
 */
function formatScore(value) {
  const num = parseFloat(value);
  if (isNaN(num)) return 'N/A';
  return Math.round(num * 10) / 10;
}

/**
 * Local fallback grade calculator if Supabase database query hasn't returned yet
 * @param {number} score - Score value (0-100)
 * @returns {Object} { grade: string, remark: string }
 */
function calculateSubjectGradeLocal(score) {
  const rounded = Math.round(parseFloat(score));
  if (isNaN(rounded)) return { grade: 'N/A', remark: 'Invalid' };

  if (rounded >= 75) return { grade: 'A1', remark: 'Excellent' };
  if (rounded >= 70) return { grade: 'B2', remark: 'Very Good' };
  if (rounded >= 65) return { grade: 'B3', remark: 'Good' };
  if (rounded >= 60) return { grade: 'C4', remark: 'Credit' };
  if (rounded >= 55) return { grade: 'C5', remark: 'Credit' };
  if (rounded >= 50) return { grade: 'C6', remark: 'Credit' };
  if (rounded >= 45) return { grade: 'D7', remark: 'Pass' };
  if (rounded >= 40) return { grade: 'E8', remark: 'Pass' };
  return { grade: 'F9', remark: 'Fail' };
}

/**
 * Local fallback overall grade/remark calculator for average performance
 * @param {number} average - Average score value
 * @returns {Object} { grade: string, remark: string }
 */
function calculateAverageGradeLocal(average) {
  const rounded = parseFloat(average);
  if (isNaN(rounded)) return { grade: 'N/A', remark: 'Invalid' };

  if (rounded >= 75) return { grade: 'Excellent', remark: 'Outstanding performance' };
  if (rounded >= 70) return { grade: 'Very Good', remark: 'Above average performance' };
  if (rounded >= 60) return { grade: 'Good', remark: 'Good performance' };
  if (rounded >= 50) return { grade: 'Credit', remark: 'Satisfactory performance' };
  if (rounded >= 40) return { grade: 'Pass', remark: 'Minimum passing performance' };
  return { grade: 'Fail', remark: 'Unsatisfactory performance' };
}

/**
 * Remote helper: Calculate subject grade using active grading schema retrieved from database
 * @param {number} score - Student score
 * @param {Array} gradingRules - Array of grading_system database items
 * @returns {Object} Grade and remark
 */
function calculateGradeWithRules(score, gradingRules) {
  const rounded = parseFloat(score);
  if (isNaN(rounded) || !gradingRules || gradingRules.length === 0) {
    return calculateSubjectGradeLocal(score);
  }

  // Filter rules by active and find matching range
  const matchedRule = gradingRules.find(rule => 
    rule.is_active && 
    rounded >= rule.lower_bound && 
    rounded <= rule.upper_bound
  );

  if (matchedRule) {
    return { grade: matchedRule.grade, remark: matchedRule.remark };
  }

  return { grade: 'N/A', remark: 'No Rule' };
}

// Export functions to global scope
window.formatDate = formatDate;
window.formatScore = formatScore;
window.calculateSubjectGradeLocal = calculateSubjectGradeLocal;
window.calculateAverageGradeLocal = calculateAverageGradeLocal;
window.calculateGradeWithRules = calculateGradeWithRules;
