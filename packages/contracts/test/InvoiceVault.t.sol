// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {IBaseStateMachine} from "@bloxchain/contracts/core/base/interface/IBaseStateMachine.sol";
import {InvoiceVault} from "../src/InvoiceVault.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

/// @dev Stands in for the Bloxchain account: only `hasRole` is read by the vault.
contract MockRoleRegistry {
    mapping(bytes32 => mapping(address => bool)) public hasRole;

    function setRole(bytes32 role, address wallet, bool granted) external {
        hasRole[role][wallet] = granted;
    }
}

contract InvoiceVaultTest is Test {
    bytes32 constant MONITOR_ROLE = keccak256("MONITOR");
    bytes32 constant REF = "INV-001";
    uint256 constant VAULT_BALANCE = 1_000e6;
    uint256 constant AMOUNT = 250e6;
    uint256 constant THRESHOLD = 2;
    uint256 constant MONITOR_COUNT = 3;

    MockUSDC token;
    MockRoleRegistry account;
    InvoiceVault vault;
    address owner = makeAddr("owner");
    address payee = makeAddr("payee");
    address attacker = makeAddr("attacker");
    address[MONITOR_COUNT] monitors;
    uint256[MONITOR_COUNT] monitorKeys;

    function setUp() public {
        token = new MockUSDC();
        account = new MockRoleRegistry();
        vault = new InvoiceVault(token, IBaseStateMachine(address(account)), MONITOR_ROLE, THRESHOLD, owner);
        token.mint(address(vault), VAULT_BALANCE);
        for (uint256 i; i < MONITOR_COUNT; ++i) {
            (monitors[i], monitorKeys[i]) = makeAddrAndKey(string.concat("monitor", vm.toString(i)));
            account.setRole(MONITOR_ROLE, monitors[i], true);
        }
    }

    function _sign(uint256 key, address recipient, uint256 amount) internal view returns (bytes memory) {
        bytes32 domainSeparator = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("InvoiceVault"),
                keccak256("1"),
                block.chainid,
                address(vault)
            )
        );
        bytes32 digest =
            MessageHashUtils.toTypedDataHash(domainSeparator, vault.paymentId(recipient, amount, REF));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    function _votes(uint256 count, address recipient, uint256 amount) internal view returns (bytes[] memory sigs) {
        sigs = new bytes[](count);
        for (uint256 i; i < count; ++i) {
            sigs[i] = _sign(monitorKeys[i], recipient, amount);
        }
    }

    function _payAsAccount(address recipient, uint256 amount) internal {
        vm.prank(address(account));
        vault.pay(recipient, amount, REF);
    }

    function test_paysWithThresholdVotes() public {
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        _payAsAccount(payee, AMOUNT);
        assertEq(token.balanceOf(payee), AMOUNT);
        assertTrue(vault.paid(vault.paymentId(payee, AMOUNT, REF)));
    }

    function test_payRevertsBelowThreshold() public {
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD - 1, payee, AMOUNT));
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.InsufficientVotes.selector, THRESHOLD - 1, THRESHOLD));
        _payAsAccount(payee, AMOUNT);
    }

    function test_payRevertsForNonAccount() public {
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        vm.prank(attacker);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.NotAccount.selector, attacker));
        vault.pay(payee, AMOUNT, REF);
    }

    function test_payRevertsOnReplay() public {
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        _payAsAccount(payee, AMOUNT);
        vm.expectRevert(
            abi.encodeWithSelector(InvoiceVault.AlreadyPaid.selector, vault.paymentId(payee, AMOUNT, REF))
        );
        _payAsAccount(payee, AMOUNT);
    }

    function test_recordVotesRejectsNonMonitor() public {
        (address outsider, uint256 outsiderKey) = makeAddrAndKey("outsider");
        bytes[] memory sigs = new bytes[](1);
        sigs[0] = _sign(outsiderKey, payee, AMOUNT);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.NotMonitor.selector, outsider));
        vault.recordVotes(payee, AMOUNT, REF, sigs);
    }

    function test_recordVotesRejectsDuplicate() public {
        bytes[] memory sigs = new bytes[](2);
        sigs[0] = _sign(monitorKeys[0], payee, AMOUNT);
        sigs[1] = sigs[0];
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.DuplicateVote.selector, monitors[0]));
        vault.recordVotes(payee, AMOUNT, REF, sigs);
    }

    function test_revokedMonitorVoteNoLongerCounts() public {
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        account.setRole(MONITOR_ROLE, monitors[0], false);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.InsufficientVotes.selector, THRESHOLD - 1, THRESHOLD));
        _payAsAccount(payee, AMOUNT);
    }

    function testFuzz_votesBindExactRecipientAndAmount(address recipient, uint256 amount) public {
        vm.assume(recipient != address(0) && amount != 0);
        vm.assume(recipient != payee || amount != AMOUNT);
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.InsufficientVotes.selector, 0, THRESHOLD));
        _payAsAccount(recipient, amount);
    }

    function test_onlyOwnerSetsThreshold() public {
        vm.prank(attacker);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, attacker));
        vault.setThreshold(1);

        vm.startPrank(owner);
        vm.expectRevert(InvoiceVault.ZeroThreshold.selector);
        vault.setThreshold(0);
        vault.setThreshold(MONITOR_COUNT);
        assertEq(vault.threshold(), MONITOR_COUNT);
    }

    function test_onlyOwnerWithdraws() public {
        vm.prank(attacker);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, attacker));
        vault.withdraw(attacker, VAULT_BALANCE);

        vm.prank(owner);
        vault.withdraw(owner, VAULT_BALANCE);
        assertEq(token.balanceOf(owner), VAULT_BALANCE);
    }
}
