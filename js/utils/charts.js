/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Chart Utilities
 * Version: 1.0
 * ============================================================
 * Provides chart creation and management functions using
 * Chart.js for analytics and statistics display.
 * ============================================================
 */

// ============================================================
// CHART CONFIGURATION
// ============================================================

// Global chart colors matching SAS theme
const CHART_COLORS = {
  primary: '#1A365D',
  primaryLight: '#2A4A7F',
  secondary: '#2C7A7B',
  secondaryLight: '#4A9E9F',
  success: '#38A169',
  danger: '#E53E3E',
  warning: '#D69E2E',
  info: '#3182CE',
  neutral: '#A0AEC0',
  neutralLight: '#CBD5E0',
  background: '#F7FAFC'
};

const CHART_COLORS_PALETTE = [
  '#1A365D', '#2C7A7B', '#38A169', '#D69E2E', '#E53E3E',
  '#3182CE', '#805AD5', '#ED64A6', '#38B2AC', '#6B46C1'
];

const CHART_BACKGROUND_COLORS = [
  'rgba(26, 54, 93, 0.7)',
  'rgba(44, 122, 123, 0.7)',
  'rgba(56, 161, 105, 0.7)',
  'rgba(214, 158, 46, 0.7)',
  'rgba(229, 62, 62, 0.7)',
  'rgba(49, 130, 206, 0.7)',
  'rgba(128, 90, 213, 0.7)'
];

const CHART_BORDER_COLORS = [
  '#1A365D',
  '#2C7A7B',
  '#38A169',
  '#D69E2E',
  '#E53E3E',
  '#3182CE',
  '#805AD5'
];

// ============================================================
// CHART DESTROY HELPER
// ============================================================

// Store chart instances for cleanup
const chartInstances = {};

/**
 * Destroy a chart instance
 * @param {string} id - Chart ID or canvas ID
 */
function destroyChart(id) {
  if (chartInstances[id]) {
    chartInstances[id].destroy();
    delete chartInstances[id];
  }
}

/**
 * Destroy all chart instances
 */
function destroyAllCharts() {
  Object.keys(chartInstances).forEach(id => {
    chartInstances[id].destroy();
    delete chartInstances[id];
  });
}

// ============================================================
// BAR CHART
// ============================================================

/**
 * Create a bar chart
 * @param {string} canvasId - Canvas element ID
 * @param {Object} data - Chart data
 * @param {Object} options - Chart options (optional)
 * @returns {Object} Chart.js instance
 */
function createBarChart(canvasId, data, options = {}) {
  destroyChart(canvasId);
  
  const ctx = document.getElementById(canvasId);
  if (!ctx) {
    console.error(`❌ Canvas element with ID "${canvasId}" not found.`);
    return null;
  }
  
  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: {
            family: 'Inter',
            size: 12
          },
          usePointStyle: true,
          padding: 20
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)'
        }
      },
      x: {
        grid: {
          display: false
        }
      }
    }
  };
  
  const mergedOptions = deepMerge(defaultOptions, options);
  
  const chart = new Chart(ctx, {
    type: 'bar',
    data: data,
    options: mergedOptions
  });
  
  chartInstances[canvasId] = chart;
  return chart;
}

// ============================================================
// LINE CHART
// ============================================================

/**
 * Create a line chart
 * @param {string} canvasId - Canvas element ID
 * @param {Object} data - Chart data
 * @param {Object} options - Chart options (optional)
 * @returns {Object} Chart.js instance
 */
function createLineChart(canvasId, data, options = {}) {
  destroyChart(canvasId);
  
  const ctx = document.getElementById(canvasId);
  if (!ctx) {
    console.error(`❌ Canvas element with ID "${canvasId}" not found.`);
    return null;
  }
  
  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: {
            family: 'Inter',
            size: 12
          },
          usePointStyle: true,
          padding: 20
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)'
        }
      },
      x: {
        grid: {
          display: false
        }
      }
    },
    elements: {
      line: {
        tension: 0.3
      },
      point: {
        radius: 4,
        hoverRadius: 6
      }
    }
  };
  
  const mergedOptions = deepMerge(defaultOptions, options);
  
  const chart = new Chart(ctx, {
    type: 'line',
    data: data,
    options: mergedOptions
  });
  
  chartInstances[canvasId] = chart;
  return chart;
}

// ============================================================
// PIE CHART
// ============================================================

/**
 * Create a pie chart
 * @param {string} canvasId - Canvas element ID
 * @param {Object} data - Chart data
 * @param {Object} options - Chart options (optional)
 * @returns {Object} Chart.js instance
 */
function createPieChart(canvasId, data, options = {}) {
  destroyChart(canvasId);
  
  const ctx = document.getElementById(canvasId);
  if (!ctx) {
    console.error(`❌ Canvas element with ID "${canvasId}" not found.`);
    return null;
  }
  
  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          font: {
            family: 'Inter',
            size: 12
          },
          usePointStyle: true,
          padding: 15
        }
      }
    }
  };
  
  const mergedOptions = deepMerge(defaultOptions, options);
  
  const chart = new Chart(ctx, {
    type: 'pie',
    data: data,
    options: mergedOptions
  });
  
  chartInstances[canvasId] = chart;
  return chart;
}

// ============================================================
// DOUGHNUT CHART
// ============================================================

/**
 * Create a doughnut chart
 * @param {string} canvasId - Canvas element ID
 * @param {Object} data - Chart data
 * @param {Object} options - Chart options (optional)
 * @returns {Object} Chart.js instance
 */
function createDoughnutChart(canvasId, data, options = {}) {
  destroyChart(canvasId);
  
  const ctx = document.getElementById(canvasId);
  if (!ctx) {
    console.error(`❌ Canvas element with ID "${canvasId}" not found.`);
    return null;
  }
  
  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: true,
    cutout: '60%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          font: {
            family: 'Inter',
            size: 12
          },
          usePointStyle: true,
          padding: 15
        }
      }
    }
  };
  
  const mergedOptions = deepMerge(defaultOptions, options);
  
  const chart = new Chart(ctx, {
    type: 'doughnut',
    data: data,
    options: mergedOptions
  });
  
  chartInstances[canvasId] = chart;
  return chart;
}

// ============================================================
// HORIZONTAL BAR CHART
// ============================================================

/**
 * Create a horizontal bar chart
 * @param {string} canvasId - Canvas element ID
 * @param {Object} data - Chart data
 * @param {Object} options - Chart options (optional)
 * @returns {Object} Chart.js instance
 */
function createHorizontalBarChart(canvasId, data, options = {}) {
  destroyChart(canvasId);
  
  const ctx = document.getElementById(canvasId);
  if (!ctx) {
    console.error(`❌ Canvas element with ID "${canvasId}" not found.`);
    return null;
  }
  
  const defaultOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          font: {
            family: 'Inter',
            size: 12
          },
          usePointStyle: true,
          padding: 20
        }
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)'
        }
      },
      y: {
        grid: {
          display: false
        }
      }
    }
  };
  
  const mergedOptions = deepMerge(defaultOptions, options);
  
  const chart = new Chart(ctx, {
    type: 'bar',
    data: data,
    options: mergedOptions
  });
  
  chartInstances[canvasId] = chart;
  return chart;
}

// ============================================================
// DATA BUILDERS
// ============================================================

/**
 * Build chart data for subject performance
 * @param {Array} subjects - Array of subject objects with name, average
 * @param {string} label - Chart label
 * @param {Array} colors - Optional colors array
 * @returns {Object} Chart data object
 */
function buildSubjectChartData(subjects, label = 'Average Score', colors = null) {
  const labels = subjects.map(s => s.name);
  const data = subjects.map(s => parseFloat(s.average) || 0);
  
  const bgColors = colors || CHART_BACKGROUND_COLORS.slice(0, subjects.length);
  const borderColors = colors || CHART_BORDER_COLORS.slice(0, subjects.length);
  
  return {
    labels: labels,
    datasets: [{
      label: label,
      data: data,
      backgroundColor: bgColors,
      borderColor: borderColors,
      borderWidth: 2
    }]
  };
}

/**
 * Build chart data for grade distribution
 * @param {Object} gradeDistribution - Object with grades as keys and counts as values
 * @param {Array} colors - Optional colors array
 * @returns {Object} Chart data object
 */
function buildGradeDistributionData(gradeDistribution, colors = null) {
  const labels = Object.keys(gradeDistribution).sort();
  const data = labels.map(key => gradeDistribution[key]);
  
  const bgColors = colors || CHART_BACKGROUND_COLORS.slice(0, labels.length);
  const borderColors = colors || CHART_BORDER_COLORS.slice(0, labels.length);
  
  return {
    labels: labels.map(g => `Grade ${g}`),
    datasets: [{
      data: data,
      backgroundColor: bgColors,
      borderColor: borderColors,
      borderWidth: 2
    }]
  };
}

/**
 * Build chart data for student progress over multiple exams
 * @param {Array} progressData - Array of objects with exam_name and score
 * @param {string} studentName - Student name for label
 * @returns {Object} Chart data object
 */
function buildProgressChartData(progressData, studentName = 'Student') {
  const labels = progressData.map(d => d.exam_name || d.name || 'Exam');
  const data = progressData.map(d => parseFloat(d.score) || 0);
  
  return {
    labels: labels,
    datasets: [{
      label: `${studentName} - Scores`,
      data: data,
      borderColor: CHART_COLORS.primary,
      backgroundColor: CHART_COLORS.primaryLight,
      fill: true,
      tension: 0.3,
      pointBackgroundColor: CHART_COLORS.primary,
      pointBorderColor: '#FFFFFF',
      pointBorderWidth: 2,
      pointRadius: 5
    }]
  };
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

/**
 * Deep merge two objects
 * @param {Object} target - Target object
 * @param {Object} source - Source object
 * @returns {Object} Merged object
 */
function deepMerge(target, source) {
  const result = { ...target };
  
  for (const key in source) {
    if (source.hasOwnProperty(key)) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = deepMerge(target[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }
  }
  
  return result;
}

/**
 * Generate a random color from the palette
 * @param {number} index - Index to select specific color
 * @returns {string} Color hex string
 */
function getChartColor(index = null) {
  if (index !== null && index < CHART_COLORS_PALETTE.length) {
    return CHART_COLORS_PALETTE[index];
  }
  
  const randomIndex = Math.floor(Math.random() * CHART_COLORS_PALETTE.length);
  return CHART_COLORS_PALETTE[randomIndex];
}

/**
 * Get chart background color palette
 * @param {number} count - Number of colors needed
 * @returns {Array} Array of background colors
 */
function getChartBackgroundColors(count = 1) {
  const colors = [];
  for (let i = 0; i < count; i++) {
    const color = CHART_BACKGROUND_COLORS[i % CHART_BACKGROUND_COLORS.length];
    colors.push(color);
  }
  return colors;
}

/**
 * Get chart border color palette
 * @param {number} count - Number of colors needed
 * @returns {Array} Array of border colors
 */
function getChartBorderColors(count = 1) {
  const colors = [];
  for (let i = 0; i < count; i++) {
    const color = CHART_BORDER_COLORS[i % CHART_BORDER_COLORS.length];
    colors.push(color);
  }
  return colors;
}

// ============================================================
// EXPOSE FUNCTIONS GLOBALLY
// ============================================================

// Chart creation
window.createBarChart = createBarChart;
window.createLineChart = createLineChart;
window.createPieChart = createPieChart;
window.createDoughnutChart = createDoughnutChart;
window.createHorizontalBarChart = createHorizontalBarChart;

// Chart management
window.destroyChart = destroyChart;
window.destroyAllCharts = destroyAllCharts;

// Data builders
window.buildSubjectChartData = buildSubjectChartData;
window.buildGradeDistributionData = buildGradeDistributionData;
window.buildProgressChartData = buildProgressChartData;

// Color utilities
window.getChartColor = getChartColor;
window.getChartBackgroundColors = getChartBackgroundColors;
window.getChartBorderColors = getChartBorderColors;

// Constants
window.CHART_COLORS = CHART_COLORS;
window.CHART_COLORS_PALETTE = CHART_COLORS_PALETTE;

console.log('✅ SAS: Chart utilities loaded.');