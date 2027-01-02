import LiveToolGuide from "@/components/tools/LiveToolGuide";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import SipCalculator from "./sip-calculator";

const heading = "text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl";
const body = "space-y-3 text-sm leading-7 text-slate-700 sm:text-base";
const link = "font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900";
const th = "px-4 py-3 text-left font-semibold text-slate-700";
const td = "whitespace-nowrap px-4 py-3 text-right tabular-nums";

const faq = [
  ["Does a SIP guarantee a positive return?", "No. SIP is a contribution method, not a guaranteed-return product. A fund's unit price can fall, and the value at redemption can be below the sum invested. The rate entered here is a mathematical assumption."],
  ["Why does this calculator differ from some other SIP calculators?", "This tool uses an effective annual return converted into an equivalent monthly rate and defaults to month-end contributions. Some tools divide the annual percentage by 12 or assume the first contribution occurs immediately. Small differences compound over long periods. Compare the rate convention and timing before comparing results."],
  ["Can I estimate my existing investment plus future SIPs?", "Yes. Enter its current market value in the existing corpus field. The calculator grows that amount from the start and adds future monthly contributions. The calculated gain is relative to that entered value, not the historical purchase cost."],
  ["What happens when I increase my SIP every year?", "An annual step-up raises each monthly contribution at the start of the next investment year. With a 10% step-up, ₹5,000 per month becomes ₹5,500 in year two and ₹6,050 in year three. Additional future value reflects both more contributions and the assumed return."],
  ["What does today's value mean?", "It is the future projected balance divided by the assumed cumulative inflation factor. It represents approximate purchasing power at today's prices, not a separate amount deposited into your account. Real household expenses can grow differently from the entered inflation rate."],
  ["Can the goal calculator show a required SIP of zero?", "Yes. If the assumed future value of the existing corpus meets the entered target, the mathematical model does not require additional contributions. That is not a guarantee that no further saving will be needed."],
  ["Does the calculator account for mutual fund expenses and tax?", "It does not deduct separate fees, exit loads or taxes. If your assumed annual return is already net of recurring fund expenses, the calculation uses that net assumption. Redemption taxes, cost basis, holding dates and applicable scheme conditions must be considered separately."],
  ["How can I calculate the actual return on a SIP I have already made?", "Actual irregular cash flows dated on their real transaction days can be evaluated using XIRR, with investments as negative flows and the final redemption or account value as a positive flow. This planner projects hypothetical future balances; it does not calculate actual XIRR or forecast a fund's performance."],
  ["What if I pause, withdraw or change my contribution midway?", "The model assumes uninterrupted monthly payments except for the selected annual step-up. To explore a change after several years, take an estimated or actual balance at that date as a new existing corpus and project the remaining years separately. Future irregular withdrawals and missed payments are not automatically simulated."],
];

export default function Page() {
  return <>
    <SurelySendHeader/>
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link href="/" className="hover:text-emerald-700">Home</Link><span aria-hidden="true">/</span><Link href="/tools" className="hover:text-emerald-700">Free tools</Link><span aria-hidden="true">/</span><span aria-current="page">SIP calculator</span>
        </nav>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">SIP Calculator</h1>
        <p className="mb-7 mt-2 max-w-3xl text-base leading-relaxed text-slate-600">Estimate the growth of a monthly investment in Indian rupees. Explore annual step-ups, changing return assumptions, the effect of inflation and the contribution needed to reach a savings goal.</p>
        <SipCalculator/>
        <article className="mt-8 space-y-9 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
          <section className={body} aria-labelledby="how-to">
            <h2 id="how-to" className={heading}>How to use the SIP calculator</h2>
            <ol className="list-decimal space-y-2 pl-5">
              <li><strong>Choose SIP projection or goal planner.</strong> Use the first to find a hypothetical future balance from a monthly contribution. Use the second to calculate the starting monthly contribution for a target amount.</li>
              <li><strong>Set an annual return assumption and time horizon.</strong> The rate represents effective annual growth under the model, not a current mutual fund return or guaranteed future rate.</li>
              <li><strong>Enter any existing corpus and annual step-up.</strong> A starting balance grows from the first day. A step-up increases the monthly SIP at every investment anniversary.</li>
              <li><strong>Account for inflation and contribution timing.</strong> Choose whether payments are made at the beginning or end of each month. If your goal is stated at today&apos;s prices, the goal planner increases it by the assumed inflation rate.</li>
              <li><strong>Review the sensitivity table and download your schedule.</strong> Compare lower and higher assumed returns, check the final-year contribution, and see year-by-year estimates rather than relying only on the final number.</li>
            </ol>
          </section>
          <section className={body}>
            <h2 className={heading}>What is a systematic investment plan?</h2>
            <p>A systematic investment plan (SIP) is a way of investing a specified sum repeatedly, often each month, instead of investing all available money at once. In a mutual fund SIP, contributions purchase units at the applicable net asset value (NAV). The number of units purchased changes when the unit price changes, even if the amount contributed stays the same.</p>
            <p>The SIP itself is not an asset class or a promise of interest. Risk depends on the investment purchased. Equity, debt and hybrid fund allocations can behave differently, and market-linked portfolios may lose money.</p>
            <h3 className="text-lg font-semibold text-slate-900">Rupee-cost averaging in practice</h3>
            <p>Assume two contributions of ₹1,000. Ignore fees, assume each purchase uses the stated NAV, and consider the units acquired:</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm"><caption className="sr-only">Two monthly unit purchases</caption><thead className="bg-slate-100"><tr>{["Contribution","NAV","Units bought","Invested"].map(t => <th scope="col" key={t} className={th}>{t}</th>)}</tr></thead><tbody className="divide-y divide-slate-100"><tr><th scope="row" className={th}>Month 1</th><td className={td}>₹100</td><td className={td}>10</td><td className={td}>₹1,000</td></tr><tr><th scope="row" className={th}>Month 2</th><td className={td}>₹80</td><td className={td}>12.5</td><td className={td}>₹1,000</td></tr></tbody></table>
            </div>
            <p>The investor owns 22.5 units for a total cost of ₹2,000, or roughly ₹88.89 per unit. But if the NAV subsequently falls to ₹70, those units would be worth ₹1,575. Regular investing changes the number of units acquired; it does not prevent losses.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>SIP calculation formula and methodology</h2>
            <p>For a constant monthly SIP of P rupees, an effective annual return of R as a percentage, and n monthly periods, the tool converts the return into its equivalent monthly rate:</p>
            <div className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-center font-semibold text-slate-900">
              r = (1 + R ÷ 100)<sup>1/12</sup> − 1
            </div>
            <p>With contributions at the end of every month, no annual step-up and no starting corpus, the future value is:</p>
            <div className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-center font-semibold text-slate-900">
              FV = P × ((1 + r)<sup>n</sup> − 1) ÷ r
            </div>
            <p>If the rate is zero, FV equals P × n. Beginning-of-month contributions multiply the fixed-contribution formula by (1 + r). An initial corpus grows separately over the full period.</p>
            <p>For a step-up plan, monthly contributions change each year. The calculator simulates each month instead of assuming a single constant contribution. The annual step-up is applied before the first payment of years two, three and onward. For end-of-month contributions, the closing balance equals the opening balance multiplied by (1 + r), plus that month&apos;s contribution.</p>
            <p>Estimated gains or losses equal the projected closing balance minus the entered initial corpus and all contributions. No intermediate balance is rounded for calculation. Rounding is used only for display and CSV output. Other calculators may use the nominal rate R ÷ 1,200 rather than the effective-rate conversion above.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>Worked example: ₹5,000 per month for 10 years</h2>
            <p>Consider ₹5,000 deposited at each month-end for 10 years, with no starting balance or step-up. At an assumed effective annual return of 12%, the equivalent monthly growth rate is approximately 0.9489%. Total contributions are ₹6,00,000.</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm"><caption className="sr-only">Worked SIP example</caption><tbody className="divide-y divide-slate-100">{[
                ["Total contributions", "₹6,00,000"],
                ["Projected value", "₹11,09,650"],
                ["Gain over contributions", "₹5,09,650"],
                ["Purchasing power at 6% annual inflation", "₹6,19,623"],
              ].map(([name,val]) => <tr key={name}><th scope="row" className={th}>{name}</th><td className={td + " font-semibold"}>{val}</td></tr>)}</tbody></table>
            </div>
            <p>These estimates show why a nominal future balance and its purchasing power should be read separately. The values are illustrative calculations with a constant rate, not a forecast for a specific investment.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>How a 10% annual step-up changes both cost and outcome</h2>
            <p>A step-up is an increase in the contribution, not a higher rate of investment return. In the same ₹5,000 monthly example, increasing the contribution by 10% at each anniversary produces a second-year SIP of ₹5,500 and a tenth-year SIP of about ₹11,790.</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-100"><tr><th scope="col" className={th}>After 10 years</th><th scope="col" className={td + " font-semibold"}>Fixed SIP</th><th scope="col" className={td + " font-semibold"}>10% step-up</th></tr></thead><tbody className="divide-y divide-slate-100">{[
              ["Total contributed","₹6,00,000","₹9,56,245"],
              ["Projected value","₹11,09,650","₹16,19,086"],
              ["Projected gain","₹5,09,650","₹6,62,841"],
              ["Final monthly SIP","₹5,000","₹11,790"],
            ].map(([name,a,b]) => <tr key={name}><th scope="row" className={th}>{name}</th><td className={td}>{a}</td><td className={td}>{b}</td></tr>)}</tbody></table></div>
            <p>The larger balance is not all extra investment gain: total contributions are also higher by about ₹3.56 lakh. A step-up plan may require a much greater monthly budget later, so the schedule displays the actual contribution at each investment year. The tool&apos;s comparison keeps the initial SIP and annual return identical.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>Goal planning: today’s ₹25 lakh is not tomorrow’s ₹25 lakh</h2>
            <p>Suppose a hypothetical expense costs ₹25,00,000 today and is expected in 10 years. At 6% assumed annual inflation, its estimated future cost is ₹44,77,119, using the relationship:</p>
            <div className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-center font-semibold text-slate-900">Future target = Today&apos;s cost × (1 + inflation rate)<sup>years</sup></div>
            <p>Under the same illustrative 12% annual return, end-of-month contributions, no starting corpus and no step-up, the required monthly SIP is approximately ₹20,174 when the target is stated in today&apos;s money. If the desired amount is instead a fixed future ₹25 lakh, the calculated contribution is ₹11,265. Both contributions are rounded up to a whole rupee.</p>
            <p>The goal planner uses the value of a ₹1 monthly contribution under the selected assumptions as a growth factor, subtracts the projected existing corpus from the future target, then divides the remaining gap by that factor. Inflation may vary by household and category of expense; a target is an estimate, not a known future price.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>Why the return assumption matters</h2>
            <p>Different return assumptions produce materially different balances even when total contributions are identical. Consider the same fixed ₹5,000 monthly SIP, 10 years, no existing corpus, and month-end deposits:</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-100"><tr><th scope="col" className={th}>Assumed annual return</th><th scope="col" className={td + " font-semibold"}>Total invested</th><th scope="col" className={td + " font-semibold"}>Estimated balance</th></tr></thead><tbody className="divide-y divide-slate-100">{[
              ["−5%","₹6,00,000","₹4,70,379"],
              ["0%","₹6,00,000","₹6,00,000"],
              ["8%","₹6,00,000","₹9,00,621"],
              ["12%","₹6,00,000","₹11,09,650"],
            ].map(([a,b,c]) => <tr key={a}><th scope="row" className={th}>{a}</th><td className={td}>{b}</td><td className={td}>{c}</td></tr>)}</tbody></table></div>
            <p>Negative returns are deliberately supported. The scenario table lets you see how a change of four percentage points on either side of your selected return affects the ending balance. This is not a statistical range; actual markets can behave outside it.</p>
            <h3 className="text-lg font-semibold text-slate-900">Why a smooth projection is different from the market</h3>
            <p>Real market returns occur in an uneven sequence. Two investments may have the same annualised return over a full period but different outcomes for a monthly investor if returns arrive in different months. This calculator applies a steady monthly growth factor and cannot simulate volatility, timing effects of changing NAVs, or the probability of reaching a goal.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>SIP, lump sum and real purchasing power</h2>
            <p>A lump sum is exposed to market movements from the beginning, whereas each SIP contribution starts at a different time. A starting balance entered in this calculator receives the full duration of modelled growth; future contributions grow only after they are deposited. Comparing those approaches without keeping total amounts and deposit timing in view can be misleading.</p>
            <p>The inflation-adjusted balance is computed as the nominal balance divided by (1 + annual inflation rate) raised to the elapsed years. For monthly rows the exponent is elapsed months divided by 12. The resulting amount expresses today&apos;s approximate purchasing power, not actual spendable redemption proceeds.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>Costs, risks and limitations</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Mutual fund returns are not guaranteed; the final market value may be below contributions.</li>
              <li>Annual return and inflation are constant assumptions. No live market data, fund rankings, historical performance or actual NAV is used.</li>
              <li>Taxes, exit loads, transaction fees, withdrawals, missed payments and changes in investment selection are not individually modelled. A rate already net of ongoing fund expenses should not have the same expenses deducted again.</li>
              <li>Existing corpus is treated as a current value, not its original tax cost. No tax liability, eligibility, scheme suitability or redemption proceeds are calculated.</li>
              <li>Calculation limits: 1–50 whole years; annual return −99% to 100%; inflation 0% to 30%; step-up 0% to 100%; starting SIP up to ₹10 crore and existing corpus up to ₹100 crore. These bounds are numerical limits, not typical or recommended investment conditions.</li>
              <li>Monthly contribution timing is simplified to the first or last instant of each month. Actual trading days and processing delays can affect investment outcomes.</li>
            </ul>
            <p>SurelySend provides this calculator for educational illustration. It does not recommend, distribute or sell mutual fund schemes through this tool. Validate any inputs and seek independently qualified assistance where needed.</p>
            <p>Further reading: <a className={link} href="https://investor.sebi.gov.in/calculators/sip_calculator.html" target="_blank" rel="noopener noreferrer">SEBI Investor — SIP calculator and illustration disclaimer</a> and <a className={link} href="https://investor.sebi.gov.in/investment-thingsbeforeinv.html" target="_blank" rel="noopener noreferrer">SEBI Investor — factors to consider before investing</a>. The examples above are original calculations using SurelySend&apos;s explicit assumptions.</p>
          </section>
          <section className={body}>
            <h2 className={heading}>Frequently asked questions</h2>
            <div className="divide-y divide-slate-200">{faq.map(([q,a]) => <details key={q} className="py-3"><summary className="cursor-pointer font-semibold text-slate-900">{q}</summary><p className="mt-2">{a}</p></details>)}</div>
          </section>
          <section className={body}>
            <h2 className={heading}>Related financial calculators</h2>
            <div className="grid gap-3 sm:grid-cols-2">{[
              ["Compound interest calculator","/tools/compound-interest-calculator","Explore compound growth for a lump sum."],
              ["Fixed deposit calculator","/tools/fd-calculator","Estimate deposit interest at stated assumptions."],
              ["EMI calculator","/tools/emi-calculator","Calculate estimated borrowing payments and costs."],
              ["All free tools","/tools","Browse SurelySend's financial and business utilities."],
            ].map(([name,href,description]) => <Link key={href} href={href} className="rounded-xl border border-slate-200 p-4 hover:border-emerald-400 hover:bg-emerald-50"><span className="font-semibold text-emerald-700">{name}</span><span className="mt-1 block text-sm text-slate-600">{description}</span></Link>)}</div>
            <p className="border-t border-slate-200 pt-4 text-xs text-slate-500">Found an issue with the calculations or accessibility? <Link className={link} href="/contact">Contact SurelySend</Link>. Read our <Link className={link} href="/privacy-policy">privacy policy</Link> and <Link className={link} href="/disclaimer">disclaimer</Link>.</p>
          </section>
        </article>
          <LiveToolGuide slug="sip-calculator" concise />
      </div>
    </main>
    <SurelySendFooter/>
  </>;
}
