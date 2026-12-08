// SPDX-License-Identifier: GPL-3.0-or-later
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {SnowmoonEthPay} from "../src/SnowmoonEthPay.sol";

/// A recipient that refuses ETH (to prove a failed forward fails the payment).
contract Refuses {
    receive() external payable {
        revert("no");
    }
}

/// A recipient that pays again from inside its receive (to prove re-entry can't trap or misattribute anything).
contract PaysBack {
    SnowmoonEthPay public pay;
    bool internal once;

    function set(SnowmoonEthPay p) external {
        pay = p;
    }

    receive() external payable {
        if (!once && address(pay) != address(0)) {
            once = true;
            pay.pay{value: msg.value / 2}();
        }
    }
}

/// A contract account paying (a smart wallet's own call): the payer recorded is the account itself.
contract SmartAccount {
    function payVia(SnowmoonEthPay p) external payable {
        p.pay{value: msg.value}();
    }

    function sendVia(address p) external payable {
        (bool ok,) = p.call{value: msg.value}("");
        require(ok, "send failed");
    }
}

contract SnowmoonEthPayTest is Test {
    event Paid(address indexed payer, uint256 amount);

    address payable internal constant SPLITS = payable(0x4FEA94B8947926DdD3c02f4e133357B547F74FfA);
    SnowmoonEthPay internal p;
    address internal alice = makeAddr("alice");

    function setUp() public {
        p = new SnowmoonEthPay(SPLITS);
        vm.deal(alice, 10 ether);
    }

    function test_recipientIsFixed() public view {
        assertEq(p.recipient(), SPLITS);
    }

    function test_noRecipientRefused() public {
        vm.expectRevert(SnowmoonEthPay.NoRecipient.selector);
        new SnowmoonEthPay(payable(address(0)));
    }

    function test_payForwardsAllAndRecordsThePayer() public {
        uint256 before = SPLITS.balance;
        vm.expectEmit(true, false, false, true, address(p));
        emit Paid(alice, 0.001 ether);
        vm.prank(alice);
        p.pay{value: 0.001 ether}();
        assertEq(SPLITS.balance - before, 0.001 ether);
        assertEq(address(p).balance, 0, "nothing is kept");
    }

    function test_plainSendPaysToo() public {
        uint256 before = SPLITS.balance;
        vm.expectEmit(true, false, false, true, address(p));
        emit Paid(alice, 0.002 ether);
        vm.prank(alice);
        (bool ok,) = address(p).call{value: 0.002 ether}("");
        assertTrue(ok);
        assertEq(SPLITS.balance - before, 0.002 ether);
        assertEq(address(p).balance, 0);
    }

    function test_nothingPaidRefused() public {
        vm.prank(alice);
        vm.expectRevert(SnowmoonEthPay.NothingPaid.selector);
        p.pay{value: 0}();
        vm.prank(alice);
        (bool ok,) = address(p).call{value: 0}("");
        assertFalse(ok);
    }

    function test_unknownCallRefused() public {
        vm.prank(alice);
        (bool ok,) = address(p).call{value: 1 ether}(abi.encodeWithSignature("withdraw()"));
        assertFalse(ok, "no fallback: an unknown call is refused, its ETH stays with the sender");
        assertEq(alice.balance, 10 ether);
    }

    function test_failedForwardFailsThePayment() public {
        SnowmoonEthPay q = new SnowmoonEthPay(payable(address(new Refuses())));
        vm.prank(alice);
        vm.expectRevert(SnowmoonEthPay.ForwardFailed.selector);
        q.pay{value: 1 ether}();
        assertEq(alice.balance, 10 ether, "the payer keeps it");
        assertEq(address(q).balance, 0);
    }

    function test_reentryRecordsEachPaymentAndKeepsNothing() public {
        PaysBack back = new PaysBack();
        SnowmoonEthPay q = new SnowmoonEthPay(payable(address(back)));
        back.set(q);
        vm.recordLogs();
        vm.prank(alice);
        q.pay{value: 1 ether}();
        assertEq(address(q).balance, 0);
        // Two events: the recipient's own half payment first (inner call), then alice's.
        assertEq(vm.getRecordedLogs().length, 2);
    }

    function test_smartAccountIsThePayer() public {
        SmartAccount acct = new SmartAccount();
        vm.deal(address(acct), 1 ether);
        vm.expectEmit(true, false, false, true, address(p));
        emit Paid(address(acct), 0.5 ether);
        vm.prank(alice);
        acct.payVia{value: 0.5 ether}(p);
        vm.expectEmit(true, false, false, true, address(p));
        emit Paid(address(acct), 0.25 ether);
        acct.sendVia{value: 0.25 ether}(address(p));
    }

    function test_twoPaymentsInOneTransactionAreSeparate() public {
        address bob = makeAddr("bob");
        vm.deal(bob, 1 ether);
        uint256 before = SPLITS.balance;
        vm.recordLogs();
        vm.prank(alice);
        p.pay{value: 0.3 ether}();
        vm.prank(bob);
        p.pay{value: 0.4 ether}();
        assertEq(vm.getRecordedLogs().length, 2);
        assertEq(SPLITS.balance - before, 0.7 ether);
    }

    function testFuzz_payForwardsExactly(uint96 amount) public {
        vm.assume(amount > 0);
        address payer = makeAddr("payer");
        vm.deal(payer, amount);
        uint256 before = SPLITS.balance;
        vm.prank(payer);
        p.pay{value: amount}();
        assertEq(SPLITS.balance - before, amount);
        assertEq(address(p).balance, 0);
        assertEq(payer.balance, 0);
    }

    /// ETH forced in without a call (a selfdestruct) isn't a payment: no event, and it can't be taken out by anyone.
    function test_forcedEthIsNotAPayment() public {
        vm.deal(address(p), 1 ether);
        assertEq(address(p).balance, 1 ether);
        vm.prank(alice);
        p.pay{value: 0.1 ether}();
        assertEq(address(p).balance, 1 ether, "a payment forwards only its own value");
    }
}
