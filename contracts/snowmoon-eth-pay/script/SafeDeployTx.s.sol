// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {SnowmoonEthPay} from "../src/SnowmoonEthPay.sol";

/// @notice Writes the Safe transaction that deploys SnowmoonEthPay on Base, and prints the address it will have.
/// @dev Sends nothing and reads no key. A Safe can't send a contract-creation transaction from the Transaction Builder,
///      so it calls the deterministic deployment proxy (CREATE2, 0x4e59b44847b379578588920cA78FbF26c0B4956C, on Base),
///      with `salt ++ initcode` as the data. The address depends only on the salt and the code, not on who sends it.
///
///   forge script script/SafeDeployTx.s.sol --rpc-url base
///
/// Writes safe-tx/deploy-8453.json for Apps → Transaction Builder → load. Then run script/Check.s.sol.
contract SafeDeployTx is Script {
    address payable internal constant SPLITS = payable(0x4FEA94B8947926DdD3c02f4e133357B547F74FfA);
    bytes32 internal constant SALT = keccak256("snowmoon.party SnowmoonEthPay v1");

    function initcode() public pure returns (bytes memory) {
        return abi.encodePacked(type(SnowmoonEthPay).creationCode, abi.encode(SPLITS));
    }

    function predicted() public pure returns (address) {
        return address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), CREATE2_FACTORY, SALT, keccak256(initcode()))))));
    }

    function run() external returns (address at, bytes memory data) {
        require(CREATE2_FACTORY.code.length > 0, "no deterministic deployment proxy on this chain");
        at = predicted();
        data = abi.encodePacked(SALT, initcode());
        string memory path = string.concat("safe-tx/deploy-", vm.toString(block.chainid), ".json");
        vm.writeFile(path, _builderJson(data));
        console2.log("chain id          ", block.chainid);
        console2.log("SnowmoonEthPay at ", at);
        console2.log("already deployed  ", at.code.length > 0);
        console2.log("recipient         ", SPLITS);
        console2.log("initcode keccak   ");
        console2.logBytes32(keccak256(initcode()));
        console2.log("Safe transaction  ", path);
    }

    function _builderJson(bytes memory data) internal view returns (string memory) {
        return string.concat(
            '{"version":"1.0","chainId":"', vm.toString(block.chainid),
            '","createdAt":', vm.toString(block.timestamp * 1000),
            ',"meta":{"name":"Snowmoon: deploy SnowmoonEthPay","description":"CREATE2 through the deterministic deployment proxy; built by script/SafeDeployTx.s.sol. Deploys to ',
            vm.toString(predicted()), '"},',
            '"transactions":[{"to":"', vm.toString(CREATE2_FACTORY), '","value":"0","data":"', vm.toString(data),
            '","contractMethod":null,"contractInputsValues":null}]}'
        );
    }
}
