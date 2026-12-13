import type {Protocol} from './value.ts';

type Route = [string,string,string];
const routes:Record<string,Route>={
  'Risk Curators':['Deposit into a curated vault after checking curator fees and the top borrower cap.','Compare market weights, idle cash and bad debt with your entry notes.','A curator can move deposits into illiquid markets. Stop adding if a single market exceeds half the vault.'],
  'Onchain Capital Allocator':['Subscribe to one transparent strategy; trace the allocator’s destination vaults and redemption window.','Reconcile share price with reported NAV and check for new destinations.','Nested vaults can hide leverage and compound withdrawal delays.'],
  RWA:['Confirm jurisdiction, KYC, minimum ticket and settlement terms before subscribing to a short-duration pool.','Reconcile custodian statements against NAV and note the next redemption date.','Off-chain defaults and transfer restrictions can block redemptions even at a stable NAV.'],
  CDP:['Post accepted collateral and mint at most 15% of its value. Repay the pilot debt before withdrawing.','Check peg and accrued interest; repay if health factor falls below 3.','Oracle gaps can trigger liquidation. Keep the minted balance available for repayment.'],
  Dexs:['Swap a small amount through the deepest pair with a 0.3% slippage cap; test the reverse quote.','Route only needed swaps and log effective prices against quotes.','Thin pools can make exits expensive. Reject high price impact and unlimited approvals.'],
  Lending:['Supply one liquid asset without borrowing; check reserve cash and utilization.','Log net supply APR and redeem if utilization persists above 90%.','A cash shortage may freeze withdrawals even for unleveraged lenders.'],
  Yield:['Enter a single unlevered strategy after isolating base yield from temporary incentives.','Record redeemable underlying per share net of performance fees.','Subsidies can mask principal losses. Exit if the source of yield changes.'],
  'Yield Aggregator':['Deposit in one auto-compounding vault after tracing its underlying pool and harvest fee.','Compare net share growth with the base pool after harvests.','A compromised strategy or upstream pool can drain multiple vaults.'],
  'Basis Trading':['Use only a capped, hedged vault; verify its spot hedge and margin reserve before subscribing.','Check funding, hedge drift and exchange exposure. Stop on negative net carry.','A broken hedge can expose principal to liquidation or exchange default.'],
  Restaking:['Delegate once to a disclosed operator after reading slashing rules and unbonding time.','Check operator uptime, new services and the exit queue.','Correlated slashing can cut principal. Allow for the entire unbonding period.'],
  Chain:['Bridge via the documented canonical route if needed, then use a native app and check finality.','Use a native service for a real task; run a light client if supported.','Bridge delays and sequencer outages can strand funds. Reserve native gas for the return.'],
  Payments:['Send a genuine small invoice payment; verify recipient settlement and routing fee.','Route only actual bills. Reconcile settled volume with receipts.','Payments may be final. Check the payee and invoice expiry before signing.'],
  'Stablecoin Wrapper':['Wrap the underlying at the published rate and unwrap a fraction to verify parity.','Compare wrapper backing and redemption rate with the underlying peg.','Both wrapper failure and a depeg can impair redemption.'],
  'Collateral Markets':['Supply eligible collateral to one isolated market without leverage; inspect haircut rules.','Review collateral caps, oracle freshness and removal conditions.','Collateral may be seized under service-specific penalties. Read the mandate first.'],
  Insurance:['Quote cover for an existing exposure. Check exclusions and buy only if the premium fits.','Review active coverage and retain evidence for a valid loss claim.','Premiums may be nonrefundable and exclusions can invalidate claims.'],
  CeDeFi:['Check KYC, custody and withdrawal limits before funding a flexible account.','Reconcile balances with reserve disclosures and check withdrawal status.','Custodial insolvency can freeze assets. Proof of assets alone omits liabilities.'],
  'Governance Incentives':['Check voting eligibility and delegate only existing voting power to a documented gauge.','Read each proposal, vote on merit and record epoch results.','Vote locks may outlast incentives. Never buy voting power to qualify.'],
  'Staking Pool':['Stake with a disclosed validator after checking commission and unbonding terms.','Track missed blocks and compare rewards with commission.','Downtime or double signing can lead to penalties during a lock.'],
  Derivatives:['Test isolated margin deposits and the withdrawal route without opening a leveraged position.','Compare funding and mark price to the spot index; keep margin unused.','Leverage and oracle divergence can exhaust margin. Avoid open exposure.'],
  'Leveraged Farming':['Use the unlevered deposit leg only if independent of borrowing; inspect utilization.','Check debt remains zero and track pool depth.','Automatic leverage can liquidate deposits. Skip mandatory borrowing.'],
  'Uncollateralized Lending':['Read borrower accounts and default terms before supplying a diversified pool.','Check arrears and remaining tenor. Freeze additions on late payments.','Unsecured default can cost the entire loan.'],
  'Liquidity Manager':['Provide a balanced pair in a wide range after checking rebalance fees.','Compare LP redemption value against holding both assets.','Divergence loss may outweigh fees. Avoid narrow ranges.'],
  'Interest Rate Derivatives':['Quote a fixed-rate position maturing inside the plan; use principal tokens only if supported.','Compare redemption yield to the floating base rate.','Early sales can crystallize a discount before maturity.'],
  'Dual-Token Stablecoin':['Check reserve coverage and try the senior stable leg only. Test redemption.','Monitor the junior buffer and peg deviation.','Losses can reach the senior leg if the junior buffer runs out.'],
  Farm:['Stake existing eligible LP receipts only after checking emissions and exit penalties.','Measure net fees against divergence loss.','LP principal can decline faster than incentives accrue.'],
  'Crypto Card Issuer':['Check regional eligibility and KYC; load only enough for a planned purchase.','Reconcile ordinary purchases, FX spreads and refunds.','Issuer freezes and FX charges can consume prepaid balances.'],
  'Prediction Market':['Read resolution criteria and compare both quotes. Use a simulation rather than betting.','Record simulated fills and compare with oracle decisions.','Contested outcomes may delay settlement. Simulations confer no eligibility.'],
  Indexes:['Inspect component weights and mint a diversified basket only if redemption is open.','Compare basket NAV to the executable sell quote.','Thin components can push the index far below NAV.']
};
routes['Anchor BTC']=routes['Decentralized BTC']=['Check BTC backing and signer quorum before testing a small mint and burn.','Reconcile reserve addresses and outstanding supply.','Signer failures and Bitcoin settlement delays can block exits.'];
const fallback:Route=['Use the smallest reversible action documented for the core product.','Reconcile receipts and test the available exit quote.','Unclear custody or exit terms are reasons to skip.'];

export function plan(record:Protocol,age:number|null) {
  const {name,chains,category,tvl_usd,change_7d}=record;
  const [action,monitor,risk]=routes[category??'']??fallback;
  const tier=tvl_usd>=250e6?2:tvl_usd>=50e6?1:0;
  const capital=[100,250,500][tier];
  const pilot=capital/5;
  const chain=chains[0]??'a verified network';
  const fees=chain==='Ethereum'||chain==='Bitcoin'?40:15;
  const weeks=(age??0)<180?12:tier===2?10:8;
  const review=Math.abs(change_7d??0)>=10?15:10;
  const caution=change_7d===null?'Check flows manually before scaling.':change_7d < -5?'Freeze additions until outflows stabilize.':change_7d>10?'Wait two weeks before scaling into the surge.':tier===2?'Split additions across two weeks.':'Scale only after a clean test.';
  const test=['Insurance','Payments','Crypto Card Issuer','Governance Incentives','Prediction Market'].includes(category??'')?'Verify the receipt and cancellation terms. Do not repeat irreversible spending for activity.':'Test a partial withdrawal first. Wait for settlement and reconcile fees before adding.';
  const farm_steps=[
    `Verify ${name} on ${chain}: match contract or issuer details to official docs. Check access and minimums; skip if ineligible.`,
    `Pilot up to $${pilot} on ${chain}. ${action}`,
    `${test} ${caution} Limit: $${capital} or 1% of liquid funds, whichever is less.`,
    `Weekly for ${weeks} weeks (${review} min each): ${monitor} Keep total gas and fees under $${fees}, including exit.`,
    `Week ${weeks}: settle obligations, request any remaining funds and revoke approvals. If a token launches, verify claim terms independently; assume no reward.`
  ];
  return {capital_tier:['Light','Core','Plus'][tier],capital_usd:capital,fee_budget_usd:fees,weeks,minutes:60+weeks*review,
    step_labels:['Verify access','Pilot','Test exit','Monitor','Close out'],step_times:['15 min','15 min','15 min',`${review} min/wk`,'15 min'],
    step_costs:['$0',`≤ $${pilot}`,`≤ $${capital} total`,`$${fees} fee cap`,'Fees reserved'],farm_steps,risk_note:risk};
}
