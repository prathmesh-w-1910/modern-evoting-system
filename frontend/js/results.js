// API Base URL
const API_URL = 'http://localhost:5000/api';

let resultsChart = null;
let turnoutChart = null;

// Show alert message
function showAlert(message, type = 'info') {
  const alertContainer = document.getElementById('alertContainer');
  if (!alertContainer) return;

  const alert = document.createElement('div');
  alert.className = `alert alert-${type}`;
  alert.innerHTML = `<span>${message}</span>`;

  alertContainer.innerHTML = '';
  alertContainer.appendChild(alert);

  setTimeout(() => {
    alert.remove();
  }, 5000);
}

// Initialize Results Page
async function initResults() {
  try {
    await checkElectionStatus();
    await loadResults();
    await loadNotaAnalytics();
    await loadTurnoutTimeline();
  } catch (error) {
    console.error('Results initialization error:', error);
    showAlert('Failed to load results. Please refresh the page.', 'error');
  }
}

// Check Election Status
async function checkElectionStatus() {
  try {
    const response = await fetch(`${API_URL}/voting/election-status`);
    const data = await response.json();

    const badge = document.getElementById('electionStatusBadge');
    
    if (data.success) {
      if (data.data.isActive) {
        badge.className = 'badge badge-success';
        badge.textContent = '🟢 Election Active';
      } else {
        badge.className = 'badge badge-danger';
        badge.textContent = '🔴 Election Ended';
      }
    }
  } catch (error) {
    console.error('Check election status error:', error);
  }
}

// Load Results
async function loadResults() {
  try {
    const response = await fetch(`${API_URL}/voting/results`);
    const data = await response.json();

    if (data.success) {
      const results = data.data.results;
      const totalVotes = data.data.totalVotes;

      // Update summary stats
      document.getElementById('totalVotes').textContent = totalVotes;
      document.getElementById('totalCandidates').textContent = results.length;

      // Find leading candidate
      if (results.length > 0) {
        const leading = results.reduce((prev, current) => 
          (prev.voteCount > current.voteCount) ? prev : current
        );
        document.getElementById('leadingCandidate').textContent = leading.name;
      }

      // Calculate turnout (assuming 100 total voters for demo)
      const turnout = totalVotes > 0 ? ((totalVotes / 100) * 100).toFixed(1) : 0;
      document.getElementById('turnoutPercent').textContent = `${turnout}%`;

      // Display results
      displayResultsTable(results, totalVotes);
      displayResultsChart(results);
      await displayCandidatesGrid();
    }
  } catch (error) {
    console.error('Load results error:', error);
    showAlert('Failed to load results.', 'error');
  }
}

// Load Turnout Timeline
async function loadTurnoutTimeline() {
  try {
    const response = await fetch(`${API_URL}/voting/turnout-timeline`);
    const data = await response.json();

    if (!data.success) return;

    const ctx = document.getElementById('turnoutChart');
    if (!ctx) return;

    if (turnoutChart) {
      turnoutChart.destroy();
    }

    turnoutChart = new Chart(ctx.getContext('2d'), {
      type: 'line',
      data: {
        labels: data.data.labels,
        datasets: [{
          label: 'Votes',
          data: data.data.counts,
          borderColor: 'rgba(16, 185, 129, 1)',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          fill: true,
          tension: 0.3,
          pointRadius: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, ticks: { precision: 0 } }
        }
      }
    });
  } catch (error) {
    console.error('Load turnout timeline error:', error);
  }
}
// Load NOTA Analytics
async function loadNotaAnalytics() {
  try {
    const response = await fetch(`${API_URL}/voting/nota-analytics`);
    const data = await response.json();

    const notaVotesEl = document.getElementById('notaVotes');
    const notaShareEl = document.getElementById('notaShare');
    if (!notaVotesEl || !notaShareEl) return;

    if (data.success) {
      notaVotesEl.textContent = data.data.notaVotes;
      notaShareEl.textContent = `${data.data.notaPercent}%`;
    }
  } catch (error) {
    console.error('Load NOTA analytics error:', error);
  }
}

// Display Results Table
function displayResultsTable(results, totalVotes) {
  const tableContainer = document.getElementById('resultsTable');

  if (results.length === 0) {
    tableContainer.innerHTML = `
      <div class="text-center" style="padding: 40px; color: #6b7280;">
        <div style="font-size: 48px; margin-bottom: 15px;">📊</div>
        <p>No votes have been cast yet.</p>
      </div>
    `;
    return;
  }

  // Sort by vote count (descending)
  const sortedResults = [...results].sort((a, b) => b.voteCount - a.voteCount);

  tableContainer.innerHTML = `
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Candidate Name</th>
            <th>Votes Received</th>
            <th>Vote Share</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${sortedResults.map((candidate, index) => {
            const percentage = totalVotes > 0 ? ((candidate.voteCount / totalVotes) * 100).toFixed(2) : 0;
            const isLeading = index === 0 && candidate.voteCount > 0;
            
            return `
              <tr>
                <td><strong>${index + 1}</strong></td>
                <td><strong>${candidate.name}</strong></td>
                <td>${candidate.voteCount}</td>
                <td>
                  <div style="display: flex; align-items: center; gap: 10px;">
                    <div style="flex: 1; background: #e5e7eb; height: 8px; border-radius: 4px; overflow: hidden;">
                      <div style="width: ${percentage}%; height: 100%; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);"></div>
                    </div>
                    <span style="min-width: 50px; text-align: right;">${percentage}%</span>
                  </div>
                </td>
                <td>
                  ${isLeading 
                    ? '<span class="badge badge-success">👑 Leading</span>' 
                    : '<span class="badge badge-info">🎯 Competing</span>'}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// Display Results Chart
function displayResultsChart(results) {
  const ctx = document.getElementById('resultsChart').getContext('2d');

  // Destroy existing chart if any
  if (resultsChart) {
    resultsChart.destroy();
  }

  if (results.length === 0) {
    return;
  }

  const labels = results.map(r => r.name);
  const votes = results.map(r => r.voteCount);

  // Generate colors
  const colors = [
    'rgba(102, 126, 234, 0.8)',
    'rgba(118, 75, 162, 0.8)',
    'rgba(16, 185, 129, 0.8)',
    'rgba(245, 158, 11, 0.8)',
    'rgba(239, 68, 68, 0.8)',
    'rgba(59, 130, 246, 0.8)',
  ];

  resultsChart = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: labels,
      datasets: [{
        label: 'Votes',
        data: votes,
        backgroundColor: colors.slice(0, results.length),
        borderColor: 'white',
        borderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            padding: 20,
            font: {
              size: 14
            }
          }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const label = context.label || '';
              const value = context.parsed || 0;
              const total = context.dataset.data.reduce((a, b) => a + b, 0);
              const percentage = ((value / total) * 100).toFixed(2);
              return `${label}: ${value} votes (${percentage}%)`;
            }
          }
        }
      }
    }
  });
}

// Display Candidates Grid
async function displayCandidatesGrid() {
  try {
    const response = await fetch(`${API_URL}/voting/candidates`);
    const data = await response.json();

    const grid = document.getElementById('candidatesGrid');

    if (data.success && data.data.length > 0) {
      const sortedCandidates = [...data.data].sort((a, b) => b.voteCount - a.voteCount);
      
      grid.innerHTML = sortedCandidates.map((candidate, index) => `
        <div class="candidate-card">
          <img src="${candidate.imageUrl}" alt="${candidate.name}" class="candidate-image"
               onerror="this.src='https://via.placeholder.com/280x220?text=${encodeURIComponent(candidate.name)}'">
          <div class="candidate-info">
            <h3 class="candidate-name">
              ${index === 0 && candidate.voteCount > 0 ? '👑 ' : ''}${candidate.name}
            </h3>
            <span class="candidate-party">${candidate.party}</span>
            <p class="candidate-motto">${candidate.motto}</p>
            <div class="candidate-votes">
              <div>
                <div class="vote-count">${candidate.voteCount}</div>
                <div class="vote-label">Votes</div>
              </div>
              ${index === 0 && candidate.voteCount > 0 
                ? '<span class="badge badge-success">Leading</span>' 
                : ''}
            </div>
          </div>
        </div>
      `).join('');
    } else {
      grid.innerHTML = `
        <div class="text-center" style="padding: 40px; color: #6b7280; grid-column: 1 / -1;">
          <div style="font-size: 48px; margin-bottom: 15px;">📋</div>
          <p>No candidates available.</p>
        </div>
      `;
    }
  } catch (error) {
    console.error('Display candidates grid error:', error);
  }
}

// Initialize on page load
window.addEventListener('DOMContentLoaded', initResults);
