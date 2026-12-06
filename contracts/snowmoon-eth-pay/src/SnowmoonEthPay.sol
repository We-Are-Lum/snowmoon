// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.28;

/// @title Snowmoon ETH payments
/// @notice Pays ETH to Snowmoon's receiving address and records who paid how much, so the site can add it to the
///         payer's prepaid balance from this one event, whatever wallet sent it (Nate, 2026-12-05: "go with the payment
///         contract"). Every wei received is forwarded in the same call; if forwarding fails, the payment fails.
/// @dev No owner, no upgrade, no stored state. The recipient is fixed at deployment (the Splits deposit address
///      0x4FEA94B8947926DdD3c02f4e133357B547F74FfA). `payer` is msg.sender: the wallet itself, an ordinary account or a
///      smart wallet (ERC-4337 or EIP-7702), never a bundler or relayer. Drafted by a coding agent (Claude, a closed
///      model by Anthropic) for the owner's review.
contract SnowmoonEthPay {
    /// @notice Where every payment goes.
    address payable public immutable recipient;

    /// @notice One payment: the paying wallet and the amount forwarded, in wei.
    event Paid(address indexed payer, uint256 amount);

    error NoRecipient();
    error NothingPaid();
    error ForwardFailed();

    constructor(address payable recipient_) {
        if (recipient_ == address(0)) revert NoRecipient();
        recipient = recipient_;
    }

    /// @notice Pay `msg.value` to the recipient.
    function pay() external payable {
        _pay();
    }

    /// @notice A plain ETH send to this contract pays too.
    receive() external payable {
        _pay();
    }

    function _pay() private {
        if (msg.value == 0) revert NothingPaid();
        (bool ok,) = recipient.call{value: msg.value}("");
        if (!ok) revert ForwardFailed();
        emit Paid(msg.sender, msg.value);
    }
}
