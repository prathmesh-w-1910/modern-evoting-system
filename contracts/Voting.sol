// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract Voting {
    struct Candidate {
        uint256 id;
        string name;
        string party;
        string motto;
        string imageUrl;
        uint256 voteCount;
        bool exists;
    }

    struct Voter {
        string userId;
        bool hasVoted;
        uint256 votedCandidateId;
        uint256 timestamp;
    }

    address public admin;
    bool public electionActive;
    uint256 public candidateCount;
    uint256 public totalVotes;
    uint256 public voterRollVersion;
    string public currentVoterRollHash;

    mapping(uint256 => Candidate) public candidates;
    mapping(string => Voter) public voters;
    mapping(uint256 => string) public voterRollHashes;
    
    uint256[] public candidateIds;
    string[] public voterIds;

    event CandidateAdded(uint256 indexed candidateId, string name, string party);
    event CandidateRemoved(uint256 indexed candidateId, string name);
    event VoteCast(string indexed voterId, uint256 indexed candidateId, uint256 timestamp);
    event ElectionStatusChanged(bool isActive);
    event VotersReset();
    event VoterRollHashCommitted(uint256 indexed version, string rollHash, uint256 timestamp);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }

    modifier electionIsActive() {
        require(electionActive, "Election is not active");
        _;
    }

    constructor() {
        admin = msg.sender;
        electionActive = false;
        candidateCount = 0;
        totalVotes = 0;
        voterRollVersion = 0;
        currentVoterRollHash = "";
    }

    // Add a new candidate
    function addCandidate(
        string memory _name,
        string memory _party,
        string memory _motto,
        string memory _imageUrl
    ) public onlyAdmin {
        candidateCount++;
        candidates[candidateCount] = Candidate({
            id: candidateCount,
            name: _name,
            party: _party,
            motto: _motto,
            imageUrl: _imageUrl,
            voteCount: 0,
            exists: true
        });
        candidateIds.push(candidateCount);
        emit CandidateAdded(candidateCount, _name, _party);
    }

    // Remove a candidate
    function removeCandidate(uint256 _candidateId) public onlyAdmin {
        require(candidates[_candidateId].exists, "Candidate does not exist");
        require(!electionActive, "Cannot remove candidate during active election");
        
        string memory candidateName = candidates[_candidateId].name;
        delete candidates[_candidateId];
        
        // Remove from candidateIds array
        for (uint256 i = 0; i < candidateIds.length; i++) {
            if (candidateIds[i] == _candidateId) {
                candidateIds[i] = candidateIds[candidateIds.length - 1];
                candidateIds.pop();
                break;
            }
        }
        
        emit CandidateRemoved(_candidateId, candidateName);
    }

    // Cast a vote
    function vote(string memory _voterId, uint256 _candidateId) public electionIsActive {
        require(!voters[_voterId].hasVoted, "You have already voted");
        require(candidates[_candidateId].exists, "Invalid candidate");

        voters[_voterId] = Voter({
            userId: _voterId,
            hasVoted: true,
            votedCandidateId: _candidateId,
            timestamp: block.timestamp
        });

        candidates[_candidateId].voteCount++;
        totalVotes++;
        voterIds.push(_voterId);

        emit VoteCast(_voterId, _candidateId, block.timestamp);
    }

    // Start election
    function startElection() public onlyAdmin {
        require(!electionActive, "Election is already active");
        require(candidateCount > 0, "Add candidates before starting election");
        electionActive = true;
        emit ElectionStatusChanged(true);
    }

    // Stop election
    function stopElection() public onlyAdmin {
        require(electionActive, "Election is not active");
        electionActive = false;
        emit ElectionStatusChanged(false);
    }

    // Reset all votes
    function resetVotes() public onlyAdmin {
        require(!electionActive, "Cannot reset votes during active election");
        
        for (uint256 i = 0; i < candidateIds.length; i++) {
            if (candidates[candidateIds[i]].exists) {
                candidates[candidateIds[i]].voteCount = 0;
            }
        }
        
        for (uint256 i = 0; i < voterIds.length; i++) {
            delete voters[voterIds[i]];
        }
        
        delete voterIds;
        totalVotes = 0;
        
        emit VotersReset();
    }

    // Anchor voter-roll snapshot hash on-chain (transparency + tamper-evidence)
    function commitVoterRollHash(string memory _rollHash) public onlyAdmin {
        require(!electionActive, "Cannot change voter roll hash during active election");
        require(bytes(_rollHash).length > 0, "Roll hash is required");

        voterRollVersion++;
        currentVoterRollHash = _rollHash;
        voterRollHashes[voterRollVersion] = _rollHash;

        emit VoterRollHashCommitted(voterRollVersion, _rollHash, block.timestamp);
    }

    // Check if user has voted
    function hasVoted(string memory _voterId) public view returns (bool) {
        return voters[_voterId].hasVoted;
    }

    // Get candidate details
    function getCandidate(uint256 _candidateId) public view returns (
        uint256 id,
        string memory name,
        string memory party,
        string memory motto,
        string memory imageUrl,
        uint256 voteCount
    ) {
        require(candidates[_candidateId].exists, "Candidate does not exist");
        Candidate memory c = candidates[_candidateId];
        return (c.id, c.name, c.party, c.motto, c.imageUrl, c.voteCount);
    }

    // Get all candidates
    function getAllCandidates() public view returns (uint256[] memory) {
        return candidateIds;
    }

    // Get election results
    function getResults() public view returns (
        uint256[] memory ids,
        string[] memory names,
        uint256[] memory votes
    ) {
        uint256 count = candidateIds.length;
        ids = new uint256[](count);
        names = new string[](count);
        votes = new uint256[](count);

        for (uint256 i = 0; i < count; i++) {
            uint256 candidateId = candidateIds[i];
            if (candidates[candidateId].exists) {
                ids[i] = candidates[candidateId].id;
                names[i] = candidates[candidateId].name;
                votes[i] = candidates[candidateId].voteCount;
            }
        }

        return (ids, names, votes);
    }
}
