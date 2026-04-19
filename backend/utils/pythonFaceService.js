const path = require('path');
const { spawn } = require('child_process');

const PYTHON_BIN = process.env.PYTHON_BIN || 'python';
const PYTHON_FACE_SCRIPT =
  process.env.PYTHON_FACE_SCRIPT || path.join(__dirname, '../../python/face_service.py');
const PYTHON_FACE_TIMEOUT_MS = Number(process.env.PYTHON_FACE_TIMEOUT_MS || 20000);

function runPythonFace(action, payload) {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_BIN, [PYTHON_FACE_SCRIPT], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      proc.kill('SIGKILL');
      reject(new Error('Python face service timeout'));
    }, PYTHON_FACE_TIMEOUT_MS);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        reject(new Error(stderr || `Python service exited with code ${code}`));
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(stdout || '{}');
      } catch (e) {
        reject(new Error(`Invalid Python response: ${e.message}`));
        return;
      }

      if (!parsed.success) {
        reject(new Error(parsed.message || 'Python face verification failed'));
        return;
      }

      resolve(parsed);
    });

    proc.stdin.write(JSON.stringify({ action, payload }));
    proc.stdin.end();
  });
}

module.exports = {
  runPythonFace
};

