const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment...");

  // Get the contract factory
  const Voting = await hre.ethers.getContractFactory("Voting");
  
  // Deploy the contract
  console.log("Deploying Voting contract...");
  const voting = await Voting.deploy();
  
  await voting.waitForDeployment();
  
  const contractAddress = await voting.getAddress();
  
  console.log(`Voting contract deployed to: ${contractAddress}`);

  // Save contract address and ABI to files
  const contractData = {
    address: contractAddress,
    network: hre.network.name,
    chainId: hre.network.config.chainId
  };

  // Save to backend config
  const backendConfigPath = path.join(__dirname, "../backend/config/contract.json");
  fs.writeFileSync(backendConfigPath, JSON.stringify(contractData, null, 2));

  // Save ABI to frontend
  const artifactPath = path.join(__dirname, "../artifacts/contracts/Voting.sol/Voting.json");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
  
  const frontendAbiPath = path.join(__dirname, "../frontend/js/abi.json");
  fs.writeFileSync(frontendAbiPath, JSON.stringify(artifact.abi, null, 2));

  console.log("Contract address and ABI saved successfully!");
  console.log("\nDeployment Summary:");
  console.log("===================");
  console.log(`Contract Address: ${contractAddress}`);
  console.log(`Network: ${hre.network.name}`);
  console.log(`Chain ID: ${hre.network.config.chainId}`);
  
  // Update .env file with contract address
  const envPath = path.join(__dirname, "../.env");
  let envContent = fs.readFileSync(envPath, "utf8");
  envContent = envContent.replace(/CONTRACT_ADDRESS=.*/g, `CONTRACT_ADDRESS=${contractAddress}`);
  fs.writeFileSync(envPath, envContent);
  
  console.log("\n✅ Deployment completed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
