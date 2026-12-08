// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {SnowmoonEthPay} from "../src/SnowmoonEthPay.sol";
import {SafeDeployTx} from "./SafeDeployTx.s.sol";

/// @notice After the Safe's transaction: checks the contract is at the predicted address, with exactly this code and
///         recipient. Reads only (the copy it compares with is made in the script's local simulation, never sent).
///
///   forge script script/Check.s.sol --rpc-url base
contract Check is Script {
    function run() external {
        SafeDeployTx d = new SafeDeployTx();
        address at = d.predicted();
        require(at.code.length > 0, "not deployed yet");
        SnowmoonEthPay live = SnowmoonEthPay(payable(at));
        SnowmoonEthPay copy = new SnowmoonEthPay(payable(0x4FEA94B8947926DdD3c02f4e133357B547F74FfA));
        require(live.recipient() == 0x4FEA94B8947926DdD3c02f4e133357B547F74FfA, "wrong recipient");
        require(keccak256(at.code) == keccak256(address(copy).code), "different code");
        console2.log("SnowmoonEthPay    ", at);
        console2.log("recipient         ", live.recipient());
        console2.log("OK: deployed with the expected code and recipient");
    }
}
