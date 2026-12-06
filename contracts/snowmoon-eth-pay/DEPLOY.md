# SnowmoonEthPay: deploying it from the Safe (Base)

DRAFT, written by a coding agent (Claude, a closed model by Anthropic) for Nate, 2026-12-05.

`SnowmoonEthPay` takes an ETH payment, forwards all of it in the same call to Snowmoon's receiving address
(`0x4FEA94B8947926DdD3c02f4e133357B547F74FfA`, Lum's Splits deposit address), and emits `Paid(payer, amount)`. The site
adds a payment to the payer's balance from that event. It has no owner, no upgrade and no stored state; the recipient
is fixed at deployment. If forwarding fails, the payment fails and the ETH stays with the payer.

No script here reads a private key. The deployment is one Safe transaction.

## Where it will be

`0xF541b4dA715371670162cd4DF6a32EE9338847A2` on Base (chain 8453). The address comes from CREATE2 through the
deterministic deployment proxy (`0x4e59b44847b379578588920cA78FbF26c0B4956C`), so it depends only on the code, the
recipient and the salt (`keccak256("snowmoon.party SnowmoonEthPay v1")`), not on who sends the transaction.
`forge script script/SafeDeployTx.s.sol --rpc-url base` prints it again and says whether it is already deployed.

## Cost

Measured on 2026-12-05 against Base: the deployment call takes about 155,000 gas, plus about 60,000 for the Safe's
own execution. At Base's 0.006 gwei that is about 0.0000013 ETH, with an L1 data fee of about 0.00000001 ETH:
**about $0.002** (ETH at $1,390). Even ten times higher fees would cost about 2 cents. Each payment through the contract
costs about 24,000–57,000 gas, a fraction of a cent on Base.

## Steps

1. **Check the transaction file.** From this folder:

   ```
   forge script script/SafeDeployTx.s.sol --rpc-url https://mainnet.base.org
   ```

   It sends nothing. It prints the address above and rewrites `safe-tx/deploy-8453.json` (the committed copy is the
   same). The transaction is a plain call: `to` the deployment proxy, value 0, data = salt followed by the contract's
   creation code and the recipient.

2. **Propose it in the Safe.** On app.safe.global, open the Safe on Base → Apps → Transaction Builder → drag in
   `safe-tx/deploy-8453.json` → Create batch → Send batch. The Safe app's simulation should succeed. The other owners
   sign and execute as usual.

3. **Check it.**

   ```
   forge script script/Check.s.sol --rpc-url https://mainnet.base.org
   ```

   It reads only. It fails unless the contract is at the address above, with exactly this code and recipient.

4. **Verify the source** (so wallets and Basescan show it). Either, with no key, on Sourcify:

   ```
   forge verify-contract 0xF541b4dA715371670162cd4DF6a32EE9338847A2 src/SnowmoonEthPay.sol:SnowmoonEthPay \
     --chain 8453 --verifier sourcify \
     --constructor-args $(cast abi-encode "f(address)" 0x4FEA94B8947926DdD3c02f4e133357B547F74FfA)
   ```

   or on Basescan with `--verifier etherscan` and an `ETHERSCAN_API_KEY` in your terminal (never in a file or chat).

5. **Tell the coding agent "deployed".** The site starts offering ETH only in the release that adds it (its PR, with
   Terms §6a), after this check passes.

## Tests

- `forge test --no-match-path 'test/fork/*'`: 12 tests, including a 2,000-run fuzz of the amount. They cover:
  - the payment is forwarded exactly, with its event;
  - a plain send pays too;
  - nothing paid, or an unknown call, is refused;
  - a failed forward fails the payment;
  - re-entry keeps nothing;
  - a contract wallet is recorded as the payer;
  - two payments stay separate;
  - ETH forced in isn't a payment.
- `BASE_RPC_URL=https://mainnet.base.org forge test --match-path 'test/fork/*'`: the rehearsal on a fork of Base.
  - The deployment is made through the real proxy, at the predicted address.
  - The real Splits deposit address accepts the forward.
  - A contract wallet is recorded as the payer.
  - Two payments with a sweep of the receiving address between them, in one block, are each read exactly.

## If the receiving address ever changes

Deploy a new contract with the new recipient (a new salt or recipient gives a new address) and change the address in
the site's settings. This one can't be changed or emptied by anyone. ETH forced into it without a call (a
selfdestruct) would stay there, as it would at any contract.
