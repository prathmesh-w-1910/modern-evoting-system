const API_URL = 'http://localhost:5000/api';

function showResult(html) {
  document.getElementById('verifyResult').innerHTML = html;
}

async function verifyTx() {
  const txHash = document.getElementById('txInput').value.trim();
  if (!txHash) {
    showResult('<div class="alert alert-warning">Please enter a transaction hash.</div>');
    return;
  }

  try {
    const response = await fetch(`${API_URL}/voting/transaction-public/${txHash}`);

    const data = await response.json();
    if (!data.success) {
      showResult(`<div class="alert alert-error">Verification failed: ${data.message}</div>`);
      return;
    }

    showResult(`
      <div class="alert alert-success">Vote recorded successfully on blockchain.</div>
      <div class="table-container">
        <table>
          <thead>
            <tr><th>Field</th><th>Value</th></tr>
          </thead>
          <tbody>
            <tr><td>Hash</td><td style="font-family:monospace;">${data.data.hash}</td></tr>
            <tr><td>Status</td><td>${data.data.status}</td></tr>
            <tr><td>Block</td><td>${data.data.blockNumber}</td></tr>
            <tr><td>Gas Used</td><td>${data.data.gasUsed}</td></tr>
          </tbody>
        </table>
      </div>
    `);
  } catch (error) {
    showResult('<div class="alert alert-error">Network error. Please try again.</div>');
  }
}

document.getElementById('verifyBtn').addEventListener('click', verifyTx);

window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const tx = params.get('tx');
  if (tx) {
    document.getElementById('txInput').value = tx;
    verifyTx();
  }
});
