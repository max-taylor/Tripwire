// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IBaseStateMachine} from "@bloxchain/contracts/core/base/interface/IBaseStateMachine.sol";

/// @title InvoiceVault
/// @notice The only spend target whitelisted on the governed Bloxchain account.
/// Bloxchain's guard checks (target, selector) but never arguments, so this
/// vault enforces the council threshold itself: `pay` releases funds only for
/// an exact (recipient, amount, ref) that at least `threshold` current monitors
/// signed. Monitor membership is read live from the account's MONITOR role.
contract InvoiceVault is Ownable2Step, EIP712 {
    using SafeERC20 for IERC20;

    bytes32 public constant PAYMENT_TYPEHASH =
        keccak256("Payment(address recipient,uint256 amount,bytes32 ref)");

    IERC20 public immutable token;
    IBaseStateMachine public immutable account;
    bytes32 public immutable monitorRole;

    uint256 public threshold;
    mapping(bytes32 paymentId => bool) public paid;
    mapping(bytes32 paymentId => address[]) private _voters;
    mapping(bytes32 paymentId => mapping(address monitor => bool)) public hasVoted;

    event VoteRecorded(bytes32 indexed paymentId, address indexed monitor);
    event Paid(bytes32 indexed paymentId, address indexed recipient, uint256 amount, bytes32 ref);
    event ThresholdSet(uint256 threshold);
    event Withdrawn(address indexed to, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error ZeroThreshold();
    error NotAccount(address caller);
    error NotMonitor(address signer);
    error DuplicateVote(address monitor);
    error AlreadyPaid(bytes32 paymentId);
    error InsufficientVotes(uint256 have, uint256 need);

    constructor(IERC20 token_, IBaseStateMachine account_, bytes32 monitorRole_, uint256 threshold_, address owner_)
        Ownable(owner_)
        EIP712("InvoiceVault", "1")
    {
        if (address(token_) == address(0) || address(account_) == address(0)) revert ZeroAddress();
        token = token_;
        account = account_;
        monitorRole = monitorRole_;
        _setThreshold(threshold_);
    }

    /// @notice Records monitor votes for one exact payment. Callable by anyone:
    /// each signature must recover to a current holder of the MONITOR role.
    function recordVotes(address recipient, uint256 amount, bytes32 ref, bytes[] calldata signatures) external {
        bytes32 id = paymentId(recipient, amount, ref);
        bytes32 digest = _hashTypedDataV4(id);
        for (uint256 i; i < signatures.length; ++i) {
            address signer = ECDSA.recover(digest, signatures[i]);
            if (!account.hasRole(monitorRole, signer)) revert NotMonitor(signer);
            if (hasVoted[id][signer]) revert DuplicateVote(signer);
            hasVoted[id][signer] = true;
            _voters[id].push(signer);
            emit VoteRecorded(id, signer);
        }
    }

    /// @notice Pays an approved payment. Only the governed account can call it,
    /// after an agent requested it and a monitor approved it through Bloxchain.
    function pay(address recipient, uint256 amount, bytes32 ref) external {
        if (msg.sender != address(account)) revert NotAccount(msg.sender);
        if (recipient == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        bytes32 id = paymentId(recipient, amount, ref);
        if (paid[id]) revert AlreadyPaid(id);
        uint256 votes = validVotes(id);
        if (votes < threshold) revert InsufficientVotes(votes, threshold);
        paid[id] = true;
        token.safeTransfer(recipient, amount);
        emit Paid(id, recipient, amount, ref);
    }

    function setThreshold(uint256 threshold_) external onlyOwner {
        _setThreshold(threshold_);
    }

    function withdraw(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        token.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }

    /// @notice The EIP-712 struct hash of a payment, used as its id and as the
    /// payload monitors sign.
    function paymentId(address recipient, uint256 amount, bytes32 ref) public pure returns (bytes32) {
        return keccak256(abi.encode(PAYMENT_TYPEHASH, recipient, amount, ref));
    }

    /// @notice Votes from wallets that still hold the MONITOR role. Revoking a
    /// monitor in Bloxchain drops its earlier votes.
    function validVotes(bytes32 id) public view returns (uint256 count) {
        address[] storage voters = _voters[id];
        for (uint256 i; i < voters.length; ++i) {
            if (account.hasRole(monitorRole, voters[i])) ++count;
        }
    }

    function _setThreshold(uint256 threshold_) private {
        if (threshold_ == 0) revert ZeroThreshold();
        threshold = threshold_;
        emit ThresholdSet(threshold_);
    }
}
