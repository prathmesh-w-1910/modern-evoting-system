const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Voting Contract", function () {
  let voting;
  let admin;
  let voter1;
  let voter2;

  beforeEach(async function () {
    [admin, voter1, voter2] = await ethers.getSigners();
    const Voting = await ethers.getContractFactory("Voting");
    voting = await Voting.deploy();
    await voting.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right admin", async function () {
      expect(await voting.admin()).to.equal(admin.address);
    });

    it("Should initialize with election inactive", async function () {
      expect(await voting.electionActive()).to.equal(false);
    });
  });

  describe("Candidate Management", function () {
    it("Should allow admin to add candidates", async function () {
      await voting.addCandidate("Alice", "Party A", "Progress for All", "alice.jpg");
      expect(await voting.candidateCount()).to.equal(1);
      
      const candidate = await voting.getCandidate(1);
      expect(candidate.name).to.equal("Alice");
      expect(candidate.party).to.equal("Party A");
    });

    it("Should not allow non-admin to add candidates", async function () {
      await expect(
        voting.connect(voter1).addCandidate("Bob", "Party B", "Change Now", "bob.jpg")
      ).to.be.revertedWith("Only admin can perform this action");
    });

    it("Should allow admin to remove candidates", async function () {
      await voting.addCandidate("Alice", "Party A", "Progress", "alice.jpg");
      await voting.removeCandidate(1);
      
      await expect(voting.getCandidate(1)).to.be.revertedWith("Candidate does not exist");
    });
  });

  describe("Voting Process", function () {
    beforeEach(async function () {
      await voting.addCandidate("Alice", "Party A", "Progress", "alice.jpg");
      await voting.addCandidate("Bob", "Party B", "Change", "bob.jpg");
      await voting.startElection();
    });

    it("Should allow voting when election is active", async function () {
      await voting.vote("voter1", 1);
      expect(await voting.hasVoted("voter1")).to.equal(true);
      expect(await voting.totalVotes()).to.equal(1);
    });

    it("Should not allow double voting", async function () {
      await voting.vote("voter1", 1);
      await expect(voting.vote("voter1", 2)).to.be.revertedWith("You have already voted");
    });

    it("Should not allow voting for invalid candidate", async function () {
      await expect(voting.vote("voter1", 999)).to.be.revertedWith("Invalid candidate");
    });
  });

  describe("Election Control", function () {
    it("Should allow admin to start election", async function () {
      await voting.addCandidate("Alice", "Party A", "Progress", "alice.jpg");
      await voting.startElection();
      expect(await voting.electionActive()).to.equal(true);
    });

    it("Should allow admin to stop election", async function () {
      await voting.addCandidate("Alice", "Party A", "Progress", "alice.jpg");
      await voting.startElection();
      await voting.stopElection();
      expect(await voting.electionActive()).to.equal(false);
    });

    it("Should allow admin to reset votes", async function () {
      await voting.addCandidate("Alice", "Party A", "Progress", "alice.jpg");
      await voting.startElection();
      await voting.vote("voter1", 1);
      await voting.stopElection();
      await voting.resetVotes();
      
      expect(await voting.totalVotes()).to.equal(0);
      expect(await voting.hasVoted("voter1")).to.equal(false);
    });
  });
});
