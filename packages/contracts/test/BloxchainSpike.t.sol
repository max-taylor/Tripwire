// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {Test} from "forge-std/Test.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {BasicAccount} from "@bloxchain/contracts/account/BasicAccount.sol";
import {EngineBlox} from "@bloxchain/contracts/core/lib/EngineBlox.sol";
import {SharedValidation} from "@bloxchain/contracts/core/lib/utils/SharedValidation.sol";
import {IBaseStateMachine} from "@bloxchain/contracts/core/base/interface/IBaseStateMachine.sol";
import {IRuntimeRBAC} from "@bloxchain/contracts/core/access/interface/IRuntimeRBAC.sol";
import {IGuardController} from "@bloxchain/contracts/core/execution/interface/IGuardController.sol";
import {RuntimeRBACDefinitions} from "@bloxchain/contracts/core/access/lib/definitions/RuntimeRBACDefinitions.sol";
import {GuardControllerDefinitions} from
    "@bloxchain/contracts/core/execution/lib/definitions/GuardControllerDefinitions.sol";
import {InvoiceVault} from "../src/InvoiceVault.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";

/// @notice Day-one spike: on a real BasicAccount, can a non-owner MONITOR role
/// sign the meta-approval and meta-cancel for an agent's `pay` request?
contract BloxchainSpikeTest is Test {
    string constant PAY_SIGNATURE = "pay(address,uint256,bytes32)";
    string constant PAY_OPERATION = "INVOICE_PAY";
    bytes32 constant AGENT_ROLE = keccak256("AGENT");
    bytes32 constant MONITOR_ROLE = keccak256("MONITOR");
    bytes32 constant REF = "INV-001";
    uint256 constant TIMELOCK = 1 days;
    uint256 constant AMOUNT = 250e6;
    uint256 constant VAULT_BALANCE = 1_000e6;
    uint256 constant THRESHOLD = 2;
    uint256 constant MONITOR_COUNT = 3;
    uint256 constant META_TTL = 1 hours;

    bytes4 constant PAY = InvoiceVault.pay.selector;
    bytes4 constant APPROVE_META = GuardControllerDefinitions.APPROVE_TIMELOCK_EXECUTION_META_SELECTOR;
    bytes4 constant CANCEL_META = GuardControllerDefinitions.CANCEL_TIMELOCK_EXECUTION_META_SELECTOR;
    bytes4 constant EXECUTE_WITH_TIMELOCK = GuardControllerDefinitions.EXECUTE_WITH_TIMELOCK_SELECTOR;

    BasicAccount account;
    InvoiceVault vault;
    MockUSDC token;

    address owner;
    uint256 ownerKey;
    address broadcaster = makeAddr("broadcaster");
    address recovery = makeAddr("recovery");
    address agent;
    uint256 agentKey;
    address payee = makeAddr("payee");
    address[MONITOR_COUNT] monitors;
    uint256[MONITOR_COUNT] monitorKeys;

    function setUp() public {
        (owner, ownerKey) = makeAddrAndKey("owner");
        (agent, agentKey) = makeAddrAndKey("agent");
        for (uint256 i; i < MONITOR_COUNT; ++i) {
            (monitors[i], monitorKeys[i]) = makeAddrAndKey(string.concat("monitor", vm.toString(i)));
        }

        account = BasicAccount(payable(Clones.clone(address(new BasicAccount()))));
        account.initialize(owner, broadcaster, recovery, TIMELOCK, address(0));

        token = new MockUSDC();
        vault = new InvoiceVault(token, IBaseStateMachine(address(account)), MONITOR_ROLE, THRESHOLD, owner);
        token.mint(address(vault), VAULT_BALANCE);

        _ownerBatch(
            GuardControllerDefinitions.GUARD_CONFIG_BATCH_META_SELECTOR,
            GuardControllerDefinitions.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR,
            GuardControllerDefinitions.CONTROLLER_CONFIG_BATCH,
            abi.encode(_guardActions())
        );
        _ownerBatch(
            RuntimeRBACDefinitions.ROLE_CONFIG_BATCH_META_SELECTOR,
            RuntimeRBACDefinitions.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR,
            RuntimeRBACDefinitions.ROLE_CONFIG_BATCH,
            abi.encode(_roleActions())
        );
    }

    // ============ The spike ============

    function test_monitorApprovalPaysOnceVotesAreIn() public {
        uint256 txId = _agentRequestsPay(payee, AMOUNT);
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));

        EngineBlox.MetaTransaction memory metaTx =
            _signedMeta(txId, APPROVE_META, EngineBlox.TxAction.SIGN_META_APPROVE, 0);

        vm.prank(broadcaster);
        account.approveTimeLockExecutionWithMetaTx(metaTx);

        assertEq(token.balanceOf(payee), AMOUNT);
        assertEq(uint8(_status(txId)), uint8(EngineBlox.TxStatus.COMPLETED));
    }

    function test_monitorCancelCancelsRequest() public {
        uint256 txId = _agentRequestsPay(payee, AMOUNT);

        EngineBlox.MetaTransaction memory metaTx = _signedMeta(txId, CANCEL_META, EngineBlox.TxAction.SIGN_META_CANCEL, 1);

        vm.prank(broadcaster);
        account.cancelTimeLockExecutionWithMetaTx(metaTx);

        assertEq(uint8(_status(txId)), uint8(EngineBlox.TxStatus.CANCELLED));
        assertEq(token.balanceOf(payee), 0);
    }

    function test_earlyApprovalFailsWithoutPaying() public {
        uint256 txId = _agentRequestsPay(payee, AMOUNT);
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD - 1, payee, AMOUNT));

        EngineBlox.MetaTransaction memory metaTx =
            _signedMeta(txId, APPROVE_META, EngineBlox.TxAction.SIGN_META_APPROVE, 0);

        vm.prank(broadcaster);
        account.approveTimeLockExecutionWithMetaTx(metaTx);

        assertEq(uint8(_status(txId)), uint8(EngineBlox.TxStatus.FAILED));
        assertEq(token.balanceOf(payee), 0);
    }

    // ============ What the agent cannot do ============

    function test_agentCannotSignApproval() public {
        uint256 txId = _agentRequestsPay(payee, AMOUNT);
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        EngineBlox.MetaTransaction memory metaTx =
            _meta(txId, APPROVE_META, EngineBlox.TxAction.SIGN_META_APPROVE, agent, agentKey);

        vm.prank(broadcaster);
        vm.expectRevert(abi.encodeWithSelector(SharedValidation.SignerNotAuthorized.selector, agent));
        account.approveTimeLockExecutionWithMetaTx(metaTx);
    }

    function test_agentCannotRequestNonWhitelistedCall() public {
        vm.prank(agent);
        vm.expectRevert();
        account.executeWithTimeLock(
            address(token), 0, token.transfer.selector, abi.encode(agent, AMOUNT), 0, keccak256(bytes(PAY_OPERATION))
        );
    }

    function test_monitorCannotApproveDirectly() public {
        uint256 txId = _agentRequestsPay(payee, AMOUNT);
        vault.recordVotes(payee, AMOUNT, REF, _votes(THRESHOLD, payee, AMOUNT));
        EngineBlox.MetaTransaction memory metaTx =
            _signedMeta(txId, APPROVE_META, EngineBlox.TxAction.SIGN_META_APPROVE, 0);

        vm.prank(monitors[0]);
        vm.expectRevert(abi.encodeWithSelector(SharedValidation.NoPermission.selector, monitors[0]));
        account.approveTimeLockExecutionWithMetaTx(metaTx);
    }

    // ============ Config ============

    function _guardActions() internal view returns (IGuardController.GuardConfigAction[] memory actions) {
        EngineBlox.TxAction[] memory supported = new EngineBlox.TxAction[](5);
        supported[0] = EngineBlox.TxAction.EXECUTE_TIME_DELAY_REQUEST;
        supported[1] = EngineBlox.TxAction.SIGN_META_APPROVE;
        supported[2] = EngineBlox.TxAction.SIGN_META_CANCEL;
        supported[3] = EngineBlox.TxAction.EXECUTE_META_APPROVE;
        supported[4] = EngineBlox.TxAction.EXECUTE_META_CANCEL;

        actions = new IGuardController.GuardConfigAction[](2);
        actions[0] = IGuardController.GuardConfigAction(
            IGuardController.GuardConfigActionType.REGISTER_FUNCTION,
            abi.encode(PAY_SIGNATURE, PAY_OPERATION, supported)
        );
        actions[1] = IGuardController.GuardConfigAction(
            IGuardController.GuardConfigActionType.ADD_TARGET_TO_WHITELIST, abi.encode(PAY, address(vault))
        );
    }

    function _roleActions() internal view returns (IRuntimeRBAC.RoleConfigAction[] memory actions) {
        actions = new IRuntimeRBAC.RoleConfigAction[](3 + MONITOR_COUNT + 6);
        uint256 n;
        actions[n++] = _roleAction(IRuntimeRBAC.RoleConfigActionType.CREATE_ROLE, abi.encode("AGENT", uint256(1)));
        actions[n++] =
            _roleAction(IRuntimeRBAC.RoleConfigActionType.CREATE_ROLE, abi.encode("MONITOR", MONITOR_COUNT));
        actions[n++] = _roleAction(IRuntimeRBAC.RoleConfigActionType.ADD_WALLET, abi.encode(AGENT_ROLE, agent));
        for (uint256 i; i < MONITOR_COUNT; ++i) {
            actions[n++] =
                _roleAction(IRuntimeRBAC.RoleConfigActionType.ADD_WALLET, abi.encode(MONITOR_ROLE, monitors[i]));
        }

        // Agent: request only, through executeWithTimeLock, for pay only.
        actions[n++] = _grant(AGENT_ROLE, EXECUTE_WITH_TIMELOCK, _bits1(EngineBlox.TxAction.EXECUTE_TIME_DELAY_REQUEST));
        actions[n++] = _grant(AGENT_ROLE, PAY, _bits1(EngineBlox.TxAction.EXECUTE_TIME_DELAY_REQUEST));

        // Monitors: sign approve and cancel on the handlers and on pay.
        actions[n++] = _grant(MONITOR_ROLE, APPROVE_META, _bits1(EngineBlox.TxAction.SIGN_META_APPROVE));
        actions[n++] = _grant(MONITOR_ROLE, CANCEL_META, _bits1(EngineBlox.TxAction.SIGN_META_CANCEL));
        actions[n++] = _grant(
            MONITOR_ROLE, PAY, _bits2(EngineBlox.TxAction.SIGN_META_APPROVE, EngineBlox.TxAction.SIGN_META_CANCEL)
        );

        // Broadcaster already holds the handler grants; it needs the execute side on pay.
        actions[n++] = _grant(
            EngineBlox.BROADCASTER_ROLE,
            PAY,
            _bits2(EngineBlox.TxAction.EXECUTE_META_APPROVE, EngineBlox.TxAction.EXECUTE_META_CANCEL)
        );
        assertEq(n, actions.length);
    }

    function _roleAction(IRuntimeRBAC.RoleConfigActionType kind, bytes memory data)
        internal
        pure
        returns (IRuntimeRBAC.RoleConfigAction memory)
    {
        return IRuntimeRBAC.RoleConfigAction(kind, data);
    }

    function _grant(bytes32 role, bytes4 selector, uint16 bitmap)
        internal
        pure
        returns (IRuntimeRBAC.RoleConfigAction memory)
    {
        bytes4[] memory handlerFor = new bytes4[](1);
        handlerFor[0] = selector;
        return _roleAction(
            IRuntimeRBAC.RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
            abi.encode(role, EngineBlox.FunctionPermission(selector, bitmap, handlerFor))
        );
    }

    function _bits1(EngineBlox.TxAction a) internal pure returns (uint16) {
        return uint16(1 << uint8(a));
    }

    function _bits2(EngineBlox.TxAction a, EngineBlox.TxAction b) internal pure returns (uint16) {
        return _bits1(a) | _bits1(b);
    }

    /// @dev Owner signs a request-and-approve config batch; the broadcaster submits it.
    function _ownerBatch(bytes4 handler, bytes4 execution, bytes32 operationType, bytes memory params) internal {
        EngineBlox.MetaTxParams memory metaParams = account.createMetaTxParams(
            address(account), handler, EngineBlox.TxAction.SIGN_META_REQUEST_AND_APPROVE, META_TTL, 0, owner
        );
        EngineBlox.MetaTransaction memory metaTx = account.generateUnsignedMetaTransactionForNew(
            owner, address(account), 0, 0, operationType, execution, params, metaParams
        );
        metaTx.signature = _signDigest(ownerKey, metaTx.message);

        vm.prank(broadcaster);
        (bool ok, bytes memory ret) = address(account).call(abi.encodeWithSelector(handler, metaTx));
        assertTrue(ok, "config batch reverted");
        uint256 txId = abi.decode(ret, (uint256));
        assertEq(uint8(_status(txId)), uint8(EngineBlox.TxStatus.COMPLETED), "config batch failed");
    }

    // ============ Helpers ============

    function _agentRequestsPay(address recipient, uint256 amount) internal returns (uint256 txId) {
        vm.prank(agent);
        txId = account.executeWithTimeLock(
            address(vault), 0, PAY, abi.encode(recipient, amount, REF), 0, keccak256(bytes(PAY_OPERATION))
        );
    }

    function _signedMeta(uint256 txId, bytes4 handler, EngineBlox.TxAction action, uint256 monitorIndex)
        internal
        view
        returns (EngineBlox.MetaTransaction memory)
    {
        return _meta(txId, handler, action, monitors[monitorIndex], monitorKeys[monitorIndex]);
    }

    function _meta(uint256 txId, bytes4 handler, EngineBlox.TxAction action, address signer, uint256 key)
        internal
        view
        returns (EngineBlox.MetaTransaction memory metaTx)
    {
        EngineBlox.MetaTxParams memory metaParams =
            account.createMetaTxParams(address(account), handler, action, META_TTL, 0, signer);
        metaTx = account.generateUnsignedMetaTransactionForExisting(txId, metaParams);
        metaTx.signature = _signDigest(key, metaTx.message);
    }

    function _signDigest(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    function _status(uint256 txId) internal returns (EngineBlox.TxStatus) {
        vm.prank(owner);
        return account.getTransaction(txId).status;
    }

    function _votes(uint256 count, address recipient, uint256 amount) internal view returns (bytes[] memory sigs) {
        bytes32 domainSeparator = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("InvoiceVault"),
                keccak256("1"),
                block.chainid,
                address(vault)
            )
        );
        bytes32 digest = MessageHashUtils.toTypedDataHash(domainSeparator, vault.paymentId(recipient, amount, REF));
        sigs = new bytes[](count);
        for (uint256 i; i < count; ++i) {
            sigs[i] = _signDigest(monitorKeys[i], digest);
        }
    }
}
