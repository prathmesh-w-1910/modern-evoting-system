# Modern E-Voting System

<p align="center">
  <img src="./assets/github-banner.svg" alt="Modern E-Voting banner" width="100%" />
</p>

<p align="center">
  <strong>A blockchain-backed e-voting platform with admin governance, voter-roll verification, OTP flow, optional face verification, and public transparency pages.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-Express-111827?style=for-the-badge&logo=node.js&logoColor=7ee787" alt="Node.js Express" />
  <img src="https://img.shields.io/badge/Solidity-Hardhat-111827?style=for-the-badge&logo=ethereum&logoColor=f59e0b" alt="Solidity Hardhat" />
  <img src="https://img.shields.io/badge/Database-MongoDB-111827?style=for-the-badge&logo=mongodb&logoColor=10b981" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Auth-JWT%20%2B%20OTP-111827?style=for-the-badge&logo=jsonwebtokens&logoColor=f97316" alt="JWT and OTP" />
  <img src="https://img.shields.io/badge/Python-OpenCV%20Face%20Mode-111827?style=for-the-badge&logo=python&logoColor=60a5fa" alt="Python OpenCV Face Mode" />
</p>

## Why This Project Stands Out

This is not just a basic voting CRUD app. The system blends a Web2 application layer with Web3 vote anchoring so that the voting journey feels practical for real users while still preserving blockchain auditability.

Key highlights:

- Blockchain smart contract for candidate management, election control, vote recording, and voter-roll hash anchoring.
- MongoDB-backed admin and voter workflows for approval, analytics, notices, and eligibility tracking.
- OTP-based login flow with optional Python-powered face verification using OpenCV SFace + YuNet.
- Constituency-aware candidate filtering so users only see eligible candidates.
- Public trust surfaces like live results, turnout timeline, NOTA analytics, candidate profiles, compliance page, ZKP explainer, and transaction verification.
- Admin tools for candidate onboarding, notices, audit logs, voter-roll proposal approval, and dashboard statistics.

## Experience Flow

```mermaid
flowchart LR
    U[Voter UI] --> A[Auth API]
    A --> M[(MongoDB)]
    A --> P[Python Face Service]
    U --> V[Voting API]
    V --> C[(Voting Smart Contract)]
    V --> M
    ADM[Admin Panel] --> X[Admin API]
    X --> M
    X --> C
    PUB[Public Pages] --> V
```

## Feature Snapshot

| Area | What it does |
| --- | --- |
| Voter onboarding | Registration with voter-roll validation, age/address checks, declaration consent, and approval workflow |
| Secure login | Password step, face verification step, OTP verification, and JWT session handling |
| Blockchain voting | Votes are cast on-chain and then reconciled with the backend using transaction receipts |
| Eligibility control | Users must be approved and verified against voter-roll data before voting |
| Admin governance | Candidate management, election start/stop/reset, notice publishing, and audit logs |
| Transparency | Public results, live results, turnout chart, NOTA analytics, and transaction verification page |
| Demo readiness | Demo mode, help page, contact page, rules page, compliance page, and ZKP explainer |

## Tech Stack

- Frontend: HTML, CSS, Vanilla JavaScript
- Backend: Node.js, Express, JWT, Multer, Nodemailer
- Database: MongoDB with Mongoose
- Blockchain: Solidity, Hardhat, Ethers.js
- Biometric option: Python + OpenCV (`opencv-contrib-python`)

## Project Structure

```text
modern_evoting/
|- backend/           # Express server, routes, models, middleware, utilities
|- contracts/         # Solidity smart contract
|- frontend/          # User, admin, and public-facing pages
|- python/            # Optional face verification service
|- scripts/           # Hardhat deployment script
|- test/              # Smart contract tests
|- hardhat.config.js
|- package.json
```

## Quick Start

### 1. Install dependencies

```bash
npm install
pip install -r python/requirements.txt
```

### 2. Create your environment file

```bash
# bash
cp .env.example .env

# PowerShell
Copy-Item .env.example .env
```

Fill the values in `.env` before starting the app.

### 3. Start local blockchain

```bash
npm run node
```

### 4. Compile and deploy the contract

```bash
npm run compile
npm run deploy
```

The deploy script updates:

- `backend/config/contract.json`
- `frontend/js/abi.json`
- `CONTRACT_ADDRESS` inside `.env`

### 5. Start backend + frontend server

```bash
npm run dev
```

Default app endpoints:

- User portal: `http://localhost:5000/`
- Admin login: `http://localhost:5000/admin`
- Results page: `http://localhost:5000/results`
- Live results: `http://localhost:5000/live-results`
- Candidate profiles: `http://localhost:5000/candidates`
- Transaction verification: `http://localhost:5000/verify`

## Environment Variables

Use `.env.example` as the reference. Important values include:

- `MONGODB_URI`
- `JWT_SECRET`
- `PORT`
- `DEFAULT_ADMIN_USERNAME`
- `DEFAULT_ADMIN_PASSWORD`
- `EMAIL_USER`
- `EMAIL_APP_PASSWORD`
- `SENDER_EMAIL`
- `USE_PYTHON_FACE`
- `PYTHON_BIN`
- `PYTHON_FACE_SCRIPT`
- `PYTHON_FACE_TIMEOUT_MS`
- `FACE_MAX_FAILS`
- `FACE_BLOCK_MINUTES`
- `VOTER_ROLL_MIN_APPROVALS`
- `CONTRACT_ADDRESS`

## Smart Contract Coverage

The `Voting.sol` contract currently handles:

- candidate creation and removal
- election start and stop
- one-voter-one-vote enforcement
- vote count aggregation
- voter-roll hash anchoring for tamper-evident governance

Run tests with:

```bash
npm test
```

## Optional Python Face Verification

If you want stricter face verification instead of the JS hash-based flow:

```env
USE_PYTHON_FACE=true
PYTHON_BIN=python
PYTHON_FACE_SCRIPT=python/face_service.py
PYTHON_FACE_TIMEOUT_MS=20000
```

More notes are available in [python/README.md](./python/README.md).

## GitHub Upload Tips

Before pushing this repo:

1. Make sure `.env` is not committed.
2. Keep `node_modules`, `cache`, `artifacts`, local uploads, and virtual environments out of Git.
3. If those files were already tracked earlier, untrack them once with `git rm -r --cached <path>` before your first clean push.

## Roadmap Ideas

- Replace demo assumptions in turnout analytics with real voter-roll denominator logic
- Move public blockchain/RPC settings into environment variables
- Add CI for contract tests and linting
- Add screenshots or a short demo GIF to this README
- Deploy frontend and backend separately for production readiness

## Ownership And Copyright

This project was independently built by the repository author(s) and is shared on GitHub for portfolio, academic, and demonstration purposes.

All source code, assets, and project materials are copyright protected. All rights are reserved.

You may view this repository for learning and evaluation, but you should not copy, reuse, redistribute, modify, or deploy this project in full or in part without explicit permission from the author(s).

## Author Note

Built as a modern academic/project-demo take on secure digital voting, combining usability, auditability, and a more presentation-ready public interface than a typical blockchain prototype.
