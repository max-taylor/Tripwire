// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title InvoiceVault
/// @notice The only spend target whitelisted on the governed account.
/// The owner pre-registers each invoice's recipient and amount. The governed
/// account can only settle an invoice by id, so whoever approves a settlement
/// cannot change where funds go or how much is paid.
contract InvoiceVault is Ownable2Step {
    using SafeERC20 for IERC20;

    struct Invoice {
        address recipient;
        uint256 amount;
        bool settled;
    }

    IERC20 public immutable token;
    address public immutable account;

    uint256 public nextInvoiceId = 1;
    mapping(uint256 id => Invoice) private _invoices;

    event InvoiceRegistered(uint256 indexed id, address indexed recipient, uint256 amount);
    event InvoiceSettled(uint256 indexed id, address indexed recipient, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error NotAccount(address caller);
    error UnknownInvoice(uint256 id);
    error AlreadySettled(uint256 id);

    constructor(IERC20 token_, address account_, address owner_) Ownable(owner_) {
        if (address(token_) == address(0) || account_ == address(0)) revert ZeroAddress();
        token = token_;
        account = account_;
    }

    function registerInvoice(address recipient, uint256 amount) external onlyOwner returns (uint256 id) {
        if (recipient == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        id = nextInvoiceId++;
        _invoices[id] = Invoice(recipient, amount, false);
        emit InvoiceRegistered(id, recipient, amount);
    }

    function settleInvoice(uint256 id) external {
        if (msg.sender != account) revert NotAccount(msg.sender);
        Invoice storage invoice = _invoices[id];
        if (invoice.recipient == address(0)) revert UnknownInvoice(id);
        if (invoice.settled) revert AlreadySettled(id);
        invoice.settled = true;
        token.safeTransfer(invoice.recipient, invoice.amount);
        emit InvoiceSettled(id, invoice.recipient, invoice.amount);
    }

    function withdraw(address to, uint256 amount) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        token.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }

    function getInvoice(uint256 id) external view returns (Invoice memory) {
        return _invoices[id];
    }
}
