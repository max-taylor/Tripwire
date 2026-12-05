// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {Test} from "forge-std/Test.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {InvoiceVault} from "../src/InvoiceVault.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

contract InvoiceVaultTest is Test {
    uint256 constant VAULT_BALANCE = 1_000e6;
    uint256 constant INVOICE_AMOUNT = 250e6;

    MockUSDC token;
    InvoiceVault vault;
    address owner = makeAddr("owner");
    address account = makeAddr("account");
    address payee = makeAddr("payee");
    address attacker = makeAddr("attacker");

    function setUp() public {
        token = new MockUSDC();
        vault = new InvoiceVault(token, account, owner);
        token.mint(address(vault), VAULT_BALANCE);
    }

    function _register() internal returns (uint256) {
        vm.prank(owner);
        return vault.registerInvoice(payee, INVOICE_AMOUNT);
    }

    function test_settlePaysRegisteredRecipientAndAmount() public {
        uint256 id = _register();
        vm.prank(account);
        vault.settleInvoice(id);
        assertEq(token.balanceOf(payee), INVOICE_AMOUNT);
        assertEq(token.balanceOf(address(vault)), VAULT_BALANCE - INVOICE_AMOUNT);
        assertTrue(vault.getInvoice(id).settled);
    }

    function test_settleRevertsForNonAccount() public {
        uint256 id = _register();
        vm.prank(attacker);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.NotAccount.selector, attacker));
        vault.settleInvoice(id);
    }

    function test_settleRevertsForUnknownInvoice() public {
        vm.prank(account);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.UnknownInvoice.selector, 42));
        vault.settleInvoice(42);
    }

    function test_settleRevertsOnReplay() public {
        uint256 id = _register();
        vm.startPrank(account);
        vault.settleInvoice(id);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.AlreadySettled.selector, id));
        vault.settleInvoice(id);
    }

    function test_onlyOwnerRegisters() public {
        vm.prank(account);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, account));
        vault.registerInvoice(attacker, INVOICE_AMOUNT);
    }

    function test_onlyOwnerWithdraws() public {
        vm.prank(account);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, account));
        vault.withdraw(attacker, VAULT_BALANCE);
    }

    function test_registerRejectsZeroInputs() public {
        vm.startPrank(owner);
        vm.expectRevert(InvoiceVault.ZeroAddress.selector);
        vault.registerInvoice(address(0), INVOICE_AMOUNT);
        vm.expectRevert(InvoiceVault.ZeroAmount.selector);
        vault.registerInvoice(payee, 0);
    }

    function testFuzz_settleNeverPaysAnyoneButRegisteredRecipient(uint256 id) public {
        uint256 registered = _register();
        vm.assume(id != registered);
        vm.prank(account);
        vm.expectRevert(abi.encodeWithSelector(InvoiceVault.UnknownInvoice.selector, id));
        vault.settleInvoice(id);
    }
}
