/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Validation Utilities
 * Version: 1.0
 * ============================================================
 * Provides validation functions for forms, scores, emails,
 * and other data types used throughout the system.
 * ============================================================
 */

// ============================================================
// SCORE VALIDATION
// ============================================================

/**
 * Validate a score value
 * @param {string|number} score - Score to validate
 * @param {number} min - Minimum allowed value (default: 0)
 * @param {number} max - Maximum allowed value (default: 100)
 * @returns {Object} Validation result with isValid and message
 */
function validateScore(score, min = 0, max = 100) {
    const num = parseFloat(score);

    if (score === null || score === undefined || score === '') {
        return { isValid: false, message: 'Score cannot be empty.' };
    }

    if (isNaN(num)) {
        return { isValid: false, message: 'Score must be a number.' };
    }

    if (num < min || num > max) {
        return { isValid: false, message: `Score must be between ${min} and ${max}.` };
    }

    // Check for decimal places (optional: allow 1 decimal place)
    if (!Number.isInteger(num) && String(num).split('.')[1].length > 1) {
        return { isValid: false, message: 'Score can have at most 1 decimal place.' };
    }

    return { isValid: true, message: 'Valid score.' };
}

/**
 * Validate multiple scores at once
 * @param {Array} scores - Array of score values
 * @param {number} min - Minimum allowed value
 * @param {number} max - Maximum allowed value
 * @returns {Object} Validation result with valid and invalid counts
 */
function validateScores(scores, min = 0, max = 100) {
    const results = scores.map(score => validateScore(score, min, max));
    const valid = results.filter(r => r.isValid).length;
    const invalid = results.filter(r => !r.isValid).length;

    return {
        valid,
        invalid,
        total: scores.length,
        results,
        isValid: invalid === 0
    };
}

// ============================================================
// EMAIL VALIDATION
// ============================================================

/**
 * Validate an email address
 * @param {string} email - Email to validate
 * @returns {Object} Validation result with isValid and message
 */
function validateEmail(email) {
    if (!email || email.trim() === '') {
        return { isValid: false, message: 'Email cannot be empty.' };
    }

    // Basic email regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
        return { isValid: false, message: 'Please enter a valid email address.' };
    }

    return { isValid: true, message: 'Valid email.' };
}

// ============================================================
// NAME VALIDATION
// ============================================================

/**
 * Validate a name (person name, subject name, etc.)
 * @param {string} name - Name to validate
 * @param {number} minLength - Minimum length (default: 2)
 * @param {number} maxLength - Maximum length (default: 100)
 * @returns {Object} Validation result with isValid and message
 */
function validateName(name, minLength = 2, maxLength = 100) {
    if (!name || name.trim() === '') {
        return { isValid: false, message: 'Name cannot be empty.' };
    }

    const trimmed = name.trim();

    if (trimmed.length < minLength) {
        return { isValid: false, message: `Name must be at least ${minLength} characters.` };
    }

    if (trimmed.length > maxLength) {
        return { isValid: false, message: `Name cannot exceed ${maxLength} characters.` };
    }

    // Allow letters, digits, spaces, hyphens, apostrophes, dots, commas,
    // parentheses and slashes — covers both person names and exam period names
    // e.g. "Mock Exam 1", "Term 2 (2025)", "O'Brien", "St. Mary's 1st Mock"
    const nameRegex = /^[a-zA-Z0-9\s\-'.,()\/]+$/;
    if (!nameRegex.test(trimmed)) {
        return { isValid: false, message: 'Name contains invalid characters.' };
    }

    return { isValid: true, message: 'Valid name.' };
}

// ============================================================
// INDEX NUMBER VALIDATION
// ============================================================

/**
 * Validate a student index number
 * @param {string} index - Index number to validate
 * @param {number} minLength - Minimum length (default: 1)
 * @param {number} maxLength - Maximum length (default: 20)
 * @returns {Object} Validation result with isValid and message
 */
function validateIndexNumber(index, minLength = 1, maxLength = 20) {
    if (index === null || index === undefined || index.trim() === '') {
        return { isValid: true, isOptional: true, message: 'Valid index number.' };
    }

    const trimmed = index.trim();

    if (trimmed.length < minLength) {
        return { isValid: false, message: `Index number must be at least ${minLength} characters.` };
    }

    if (trimmed.length > maxLength) {
        return { isValid: false, message: `Index number cannot exceed ${maxLength} characters.` };
    }

    // Allow letters, numbers, hyphens, and slashes
    const indexRegex = /^[a-zA-Z0-9\-/]+$/;
    if (!indexRegex.test(trimmed)) {
        return { isValid: false, message: 'Index number contains invalid characters.' };
    }

    return { isValid: true, message: 'Valid index number.' };
}

// ============================================================
// DATE VALIDATION
// ============================================================

/**
 * Validate a date string
 * @param {string} dateStr - Date string to validate (YYYY-MM-DD)
 * @returns {Object} Validation result with isValid and message
 */
function validateDate(dateStr) {
    if (!dateStr || dateStr.trim() === '') {
        return { isValid: false, message: 'Date cannot be empty.' };
    }

    const date = new Date(dateStr);

    if (isNaN(date.getTime())) {
        return { isValid: false, message: 'Please enter a valid date.' };
    }

    // Check if date is in the past (optional)
    // const today = new Date();
    // today.setHours(0, 0, 0, 0);
    // if (date < today) {
    //   return { isValid: false, message: 'Date cannot be in the past.' };
    // }

    return { isValid: true, message: 'Valid date.' };
}

// ============================================================
// PASSWORD VALIDATION
// ============================================================

/**
 * Validate a password
 * @param {string} password - Password to validate
 * @param {number} minLength - Minimum length (default: 6)
 * @returns {Object} Validation result with isValid and message
 */
function validatePassword(password, minLength = 6) {
    if (!password || password.trim() === '') {
        return { isValid: false, message: 'Password cannot be empty.' };
    }

    if (password.length < minLength) {
        return { isValid: false, message: `Password must be at least ${minLength} characters.` };
    }

    // Optional: Check for complexity
    // const hasUppercase = /[A-Z]/.test(password);
    // const hasLowercase = /[a-z]/.test(password);
    // const hasNumber = /[0-9]/.test(password);
    // 
    // if (!hasUppercase || !hasLowercase || !hasNumber) {
    //   return { isValid: false, message: 'Password must contain uppercase, lowercase, and number.' };
    // }

    return { isValid: true, message: 'Valid password.' };
}

// ============================================================
// FORM VALIDATION
// ============================================================

/**
 * Validate a form with multiple fields
 * @param {Object} fields - Object with field names and validation functions
 * @returns {Object} Validation result with isValid and errors
 */
function validateForm(fields) {
    const errors = {};
    let isValid = true;

    for (const [fieldName, config] of Object.entries(fields)) {
        const { value, validators } = config;

        for (const validator of validators) {
            const result = validator(value);
            if (!result.isValid) {
                errors[fieldName] = result.message;
                isValid = false;
                break;
            }
        }
    }

    return {
        isValid,
        errors,
        hasErrors: !isValid
    };
}

// ============================================================
// FIELD REQUIRED VALIDATION
// ============================================================

/**
 * Check if a field is required and not empty
 * @param {any} value - Field value to check
 * @param {string} fieldName - Field name for error message
 * @returns {Object} Validation result with isValid and message
 */
function isRequired(value, fieldName = 'Field') {
    if (value === null || value === undefined || value === '') {
        return { isValid: false, message: `${fieldName} is required.` };
    }

    if (typeof value === 'string' && value.trim() === '') {
        return { isValid: false, message: `${fieldName} cannot be empty.` };
    }

    return { isValid: true, message: `${fieldName} is valid.` };
}

// ============================================================
// NUMBER RANGE VALIDATION
// ============================================================

/**
 * Validate that a number is within a range
 * @param {number} value - Number to validate
 * @param {number} min - Minimum allowed value
 * @param {number} max - Maximum allowed value
 * @param {string} fieldName - Field name for error message
 * @returns {Object} Validation result with isValid and message
 */
function validateNumberRange(value, min, max, fieldName = 'Value') {
    if (isNaN(parseFloat(value))) {
        return { isValid: false, message: `${fieldName} must be a number.` };
    }

    const num = parseFloat(value);

    if (num < min) {
        return { isValid: false, message: `${fieldName} must be at least ${min}.` };
    }

    if (num > max) {
        return { isValid: false, message: `${fieldName} cannot exceed ${max}.` };
    }

    return { isValid: true, message: `${fieldName} is valid.` };
}

// ============================================================
// UNIQUE CHECK (Async)
// ============================================================

/**
 * Check if a value is unique in a database table
 * @param {string} table - Table name
 * @param {string} column - Column name
 * @param {string} value - Value to check
 * @param {string} excludeId - ID to exclude (for updates)
 * @returns {Promise<Object>} Validation result with isValid and message
 */
async function checkUnique(table, column, value, excludeId = null) {
    try {
        let query = supabaseClient
            .from(table)
            .select('id')
            .eq(column, value);

        if (excludeId) {
            query = query.neq('id', excludeId);
        }

        const { data, error } = await query;

        if (error) throw error;

        if (data && data.length > 0) {
            return {
                isValid: false,
                message: `This ${column} already exists. Please use a different value.`
            };
        }

        return { isValid: true, message: 'Value is unique.' };

    } catch (error) {
        console.error('❌ Error checking uniqueness:', error.message);
        return { isValid: false, message: 'Error checking uniqueness.' };
    }
}

// ============================================================
// EXPOSE FUNCTIONS GLOBALLY
// ============================================================

window.validateScore = validateScore;
window.validateScores = validateScores;
window.validateEmail = validateEmail;
window.validateName = validateName;
window.validateIndexNumber = validateIndexNumber;
window.validateDate = validateDate;
window.validatePassword = validatePassword;
window.validateForm = validateForm;
window.isRequired = isRequired;
window.validateNumberRange = validateNumberRange;
window.checkUnique = checkUnique;

console.log('✅ SAS: Validation utilities loaded.');