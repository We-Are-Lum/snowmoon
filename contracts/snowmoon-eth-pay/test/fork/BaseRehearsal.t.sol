// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.28;

import {Test, Vm} from "forge-std/Test.sol";
import {SnowmoonEthPay} from "../../src/SnowmoonEthPay.sol";
import {SafeDeployTx} from "../../script/SafeDeployTx.s.sol";

contract ContractWallet {
    function payVia(SnowmoonEthPay p) external payable {
        p.pay{value: msg.value}();
    }
}

/// @notice The deployment and payments rehearsed on a fork of Base mainnet, against the real deterministic deployment
///         proxy and the real receiving address (the Splits deposit proxy). Skipped unless BASE_RPC_URL is set:
///
///   BASE_RPC_URL=https://mainnet.base.org forge test --match-path test/fork/BaseRehearsal.t.sol -vv
contract BaseRehearsal is Test {
    event Paid(address indexed payer, uint256 amount);

    address internal constant FACTORY = 0x4e59b44847b379578588920cA78FbF26c0B4956C;
    address payable internal constant SPLITS = payable(0x4FEA94B8947926DdD3c02f4e133357B547F74FfA);
    SafeDeployTx internal d;
    SnowmoonEthPay internal p;
    bool internal on;

    function setUp() public {
        string memory url = vm.envOr("BASE_RPC_URL", string(""));
        if (bytes(url).length == 0) return;
        vm.createSelectFork(url);
        on = true;
        d = new SafeDeployTx();
        // What the Safe's transaction does: a plain call to the deployment proxy with salt ++ initcode. Any sender gets
        // the same address; this stands in for the Safe.
        address safe = makeAddr("safe");
        vm.prank(safe);
        (bool ok,) = FACTORY.call(abi.encodePacked(keccak256("snowmoon.party SnowmoonEthPay v1"), d.initcode()));
        require(ok, "deployment call failed");
        p = SnowmoonEthPay(payable(d.predicted()));
    }

    function test_deployedWhereTheScriptSays() public view {
        if (!on) return;
        assertEq(block.chainid, 8453);
        assertGt(address(p).code.length, 0);
        assertEq(p.recipient(), SPLITS);
        assertGt(SPLITS.code.length, 0, "the Splits deposit address is a contract (its proxy)");
    }

    function test_theRealSplitsAddressAcceptsAForward() public {
        if (!on) return;
        address payer = makeAddr("payer");
        vm.deal(payer, 1 ether);
        uint256 before = SPLITS.balance;
        vm.expectEmit(true, false, false, true, address(p));
        emit Paid(payer, 0.0004 ether);
        vm.prank(payer);
        uint256 g = gasleft();
        p.pay{value: 0.0004 ether}();
        emit log_named_uint("gas for pay() from a plain account (cold)", g - gasleft());
        assertEq(SPLITS.balance - before, 0.0004 ether);
        assertEq(address(p).balance, 0);
    }

    function test_aContractWalletIsThePayer() public {
        if (!on) return;
        ContractWallet w = new ContractWallet();
        vm.deal(address(w), 1 ether);
        vm.expectEmit(true, false, false, true, address(p));
        emit Paid(address(w), 0.001 ether);
        w.payVia{value: 0.001 ether}(p);
    }

    /// Two payments and a sweep of the receiving address in the same block: each payment's event still says exactly
    /// what it paid (the old balance-rise reading would have seen nothing, or the wrong amount).
    function test_twoPaymentsAndASweepInOneBlock() public {
        if (!on) return;
        address a = makeAddr("a");
        address b = makeAddr("b");
        vm.deal(a, 1 ether);
        vm.deal(b, 1 ether);
        vm.recordLogs();
        vm.prank(a);
        p.pay{value: 0.0003 ether}();
        // The sweep: the receiving address sends everything away, as the Splits automation does.
        uint256 all = SPLITS.balance;
        vm.prank(SPLITS);
        (bool ok,) = payable(makeAddr("splits-sweep")).call{value: all}("");
        require(ok);
        vm.prank(b);
        p.pay{value: 0.0005 ether}();
        Vm.Log[] memory logs = vm.getRecordedLogs();
        uint256 n;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter != address(p)) continue;
            address payer = address(uint160(uint256(logs[i].topics[1])));
            uint256 amount = abi.decode(logs[i].data, (uint256));
            if (n == 0) {
                assertEq(payer, a);
                assertEq(amount, 0.0003 ether);
            } else {
                assertEq(payer, b);
                assertEq(amount, 0.0005 ether);
            }
            ++n;
        }
        assertEq(n, 2);
        assertEq(SPLITS.balance, 0.0005 ether, "the balance after the sweep says nothing about the first payment");
    }
}
