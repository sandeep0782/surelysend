import LiveToolGuide from "@/components/tools/LiveToolGuide";
import Link from "next/link";
import SurelySendHeader from "@/components/layout/SurelySendHeader";
import SurelySendFooter from "@/components/layout/SurelySendFooter";
import EmiCalculator from "./emi-calculator";

const heading = "text-xl font-semibold tracking-tight text-slate-900";
const body = "space-y-3 text-sm leading-7 text-slate-700";
const link = "font-medium text-emerald-700 underline underline-offset-4 hover:text-emerald-900";
const questions = [
  ["Does a lower EMI mean a cheaper loan?", "Not necessarily. A longer tenure usually reduces the monthly EMI but increases the number of months for which interest is charged. Compare total interest, upfront charges and the monthly budget together."],
  ["What happens if the interest rate changes?", "This calculator assumes a constant rate. With a floating-rate loan, the lender may change the EMI, the remaining tenure or both. Recalculate using the current outstanding principal, new annual rate and remaining repayment period; refer to the lender’s revised schedule."],
  ["Can I calculate a zero-interest loan?", "Yes. Enter 0% as the annual rate. Your regular payment is the principal divided by the number of months. Add any actual upfront fees separately because a zero-interest offer can still have a cost."],
  ["Why does my bank’s EMI differ slightly?", "Lenders may round instalments differently, charge interest daily, use a different first repayment date or finance fees. The calculator uses equal monthly periods and an annual nominal rate divided by 12. Confirm the lender’s actual repayment schedule before signing."],
  ["How do I calculate the effect of a part-payment?", "Enter a recurring monthly extra principal amount to see a shorter estimated tenure and interest savings. A single lump-sum prepayment at a future date is not modelled. Check restrictions, charges and lender treatment before prepaying."],
  ["Is the calculator’s total cash outlay the same as APR?", "No. Cash outlay is the sum of principal, interest and entered fees in rupees. APR is an annualised measure of the cost of credit. The calculator does not estimate APR or all lender-specific charges."],
  ["Can I use this for a home, car or personal loan?", "Yes, for loans that follow the fixed-rate monthly reducing-balance model. It is not designed for flat-rate interest, overdrafts, balloon payments, interest-only periods or loans with irregular instalments."],
];

export default function Page() {
  return (
    <>
      <SurelySendHeader />
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-2 text-sm text-slate-500">
            <Link href="/" className="hover:text-emerald-700">Home</Link><span aria-hidden="true">/</span><Link href="/tools" className="hover:text-emerald-700">Free tools</Link><span aria-hidden="true">/</span><span aria-current="page">EMI calculator</span>
          </nav>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">EMI Calculator</h1>
          <p className="mb-7 mt-2 max-w-3xl text-base leading-relaxed text-slate-600">Estimate your monthly loan instalment, compare borrowing offers and understand how extra repayments affect interest and repayment time. All amounts are in Indian rupees (₹).</p>
          <EmiCalculator />
          <article className="mt-8 space-y-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <section className={body} aria-labelledby="how-to-use">
              <h2 id="how-to-use" className={heading}>How to use the EMI calculator</h2>
              <ol className="list-decimal space-y-2 pl-5">
                <li><strong>Enter the amount borrowed.</strong> Use the financed principal, not the total price of the property, vehicle or purchase. For a ₹12 lakh vehicle with a ₹3 lakh down payment, the principal starts at ₹9 lakh before any financed fees.</li>
                <li><strong>Enter the annual nominal interest rate.</strong> Obtain this from your loan offer. Do not enter a monthly rate or substitute APR for the nominal rate.</li>
                <li><strong>Choose a repayment period.</strong> Enter years or whole months. Review both the estimated monthly instalment and total interest to understand the trade-off.</li>
                <li><strong>Include charges and compare.</strong> Add known upfront charges that are not financed, and use the second-offer comparison with the same principal. If planning additional repayments, enter the amount you expect to pay every month.</li>
                <li><strong>Review and download the schedule.</strong> Use the annual view for an overview or monthly CSV for a detailed repayment plan. Check the estimates against your lender’s documents.</li>
              </ol>
            </section>
            <section className={body}>
              <h2 className={heading}>What is EMI and how is it calculated?</h2>
              <p>An equated monthly instalment (EMI) is a regular loan payment comprising interest on the outstanding balance and a contribution towards borrowed principal. With a fixed rate and equal monthly periods, the scheduled instalment stays constant, but the split between principal and interest changes as the balance falls.</p>
              <div className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-center text-base font-semibold text-slate-900 sm:text-lg">
                EMI = P × r ÷ (1 − (1 + r)<sup>−n</sup>)
              </div>
              <dl className="grid gap-2 sm:grid-cols-3">
                <div><dt className="font-semibold">P — Principal</dt><dd>Amount financed in rupees</dd></div>
                <div><dt className="font-semibold">r — Monthly rate</dt><dd>Annual rate (%) ÷ 1,200</dd></div>
                <div><dt className="font-semibold">n — Tenure</dt><dd>Total monthly instalments</dd></div>
              </dl>
              <p>At zero interest, the formula becomes P ÷ n. For each payment, the model computes interest from the opening balance, subtracts that interest from the regular EMI to obtain the principal payment, then reduces the outstanding balance. Additional payments are allocated to principal.</p>
            </section>
            <section className={body}>
              <h2 className={heading}>Worked example: a ₹5 lakh loan at 10% interest</h2>
              <p>Suppose you borrow ₹5,00,000 at a fixed annual rate of 10% for five years, with no fees. This is an illustration, not a current loan offer. The monthly rate is 0.10 ÷ 12 and the number of payments is 60.</p>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm"><caption className="sr-only">Five-year loan example</caption><tbody className="divide-y divide-slate-100">{[
                  ["Regular monthly EMI", "₹10,623.52"],
                  ["Interest in the first month", "₹4,166.67"],
                  ["Principal repaid in the first month", "₹6,456.86"],
                  ["Closing balance after the first EMI", "₹4,93,543.14"],
                  ["Total interest over 60 months", "₹1,37,411.34"],
                  ["Total loan repayment", "₹6,37,411.34"],
                ].map(([label, value]) => <tr key={label}><th scope="row" className="px-4 py-3 text-left font-medium">{label}</th><td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{value}</td></tr>)}</tbody></table>
              </div>
              <p>Even though the first instalment contains over ₹4,000 of interest, later interest amounts typically fall as principal is repaid. This is why early principal reductions can have a larger effect on future interest. The example is rounded for display, not rounded at each calculation step.</p>
            </section>
            <section className={body}>
              <h2 className={heading}>Three years or five years: the real cost of a lower EMI</h2>
              <p>For the same ₹5 lakh principal and 10% annual rate, compare two repayment periods without fees or voluntary prepayments.</p>
              <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-sm"><thead className="bg-slate-100"><tr><th scope="col" className="px-4 py-3 text-left">Loan tenure</th><th scope="col" className="px-4 py-3 text-right">Monthly EMI</th><th scope="col" className="px-4 py-3 text-right">Total interest</th></tr></thead><tbody className="divide-y divide-slate-100"><tr><th scope="row" className="px-4 py-3 text-left font-medium">36 months</th><td className="whitespace-nowrap px-4 py-3 text-right">₹16,133.59</td><td className="whitespace-nowrap px-4 py-3 text-right">₹80,809.37</td></tr><tr><th scope="row" className="px-4 py-3 text-left font-medium">60 months</th><td className="whitespace-nowrap px-4 py-3 text-right">₹10,623.52</td><td className="whitespace-nowrap px-4 py-3 text-right">₹1,37,411.34</td></tr></tbody></table></div>
              <p>The longer term reduces the estimated monthly commitment by ₹5,510.07, but adds ₹56,601.97 in total interest. A shorter term imposes a higher monthly commitment; its suitability depends on available cash flow, other obligations and emergency reserves.</p>
            </section>
            <section className={body}>
              <h2 className={heading}>How an extra ₹2,000 per month changes the repayment</h2>
              <p>Return to the five-year example and add ₹2,000 towards principal after each monthly EMI, assuming the lender maintains the regular EMI and charges no prepayment penalty. The estimated monthly budget becomes ₹12,623.52 until the final payment. The loan is repaid in 49 months rather than 60, with interest of approximately ₹1,09,349.70 — an estimated saving of ₹28,061.64.</p>
              <p>Actual prepayment conditions vary. Some lenders apply part-payments only at specified intervals, or recalculate the instalment instead of shortening the term. Check applicable charges and how additional payments are applied before relying on the estimate.</p>
            </section>
            <section className={body}>
              <h2 className={heading}>EMI, fees and APR: what to compare before borrowing</h2>
              <p>Two offers with the same EMI can have different total costs. For example, a ₹5,000 upfront fee on the five-year loan above raises the cash outlay from ₹6,37,411.34 to ₹6,42,411.34 without changing the EMI, provided that fee is paid separately.</p>
              <p>The Reserve Bank of India’s Key Facts Statement framework for covered loans requires disclosure of information including annual percentage rate (APR) and an amortisation schedule. APR incorporates the cost of credit as prescribed, including relevant charges. Do not confuse the nominal interest rate or the total cash paid in rupees with APR.</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Check whether fees are paid upfront or added to principal.</li>
                <li>Check the rate type, repayment schedule, any applicable taxes and prepayment terms.</li>
                <li>Compare the lender’s APR and the amount actually received, not only the advertised interest rate.</li>
                <li>Account for late-payment charges or other contingent costs separately; they are not simulated here.</li>
              </ul>
              <p>Reference: <a className={link} href="https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12663&amp;Mode=" target="_blank" rel="noopener noreferrer">Reserve Bank of India — Key Facts Statement (KFS) for Loans &amp; Advances, 15 April 2024</a>. Check current lender-specific terms and applicable RBI directions.</p>
            </section>
            <section className={body}>
              <h2 className={heading}>Calculation methodology and limitations</h2>
              <p>The calculator supports fixed annual nominal rates from 0% to 60%, a positive principal up to ₹100 crore, and 1 to 600 whole monthly periods. It uses a monthly reducing balance, equal-length repayment periods, fees paid separately, and optional extra principal payments starting with the first EMI. The final repayment is limited to the remaining principal plus accrued interest. Internally, amounts are calculated without rounding each month&apos;s instalment; displayed amounts are rounded to paise.</p>
              <p>It does not model changes in rates, daily interest, moratoriums, irregular payments, a lump sum at a future date, flat-rate loans, taxes or penalties that have not been entered as upfront charges. Results are illustrative financial planning estimates, not an offer, eligibility assessment or personalised financial advice.</p>
            </section>
            <section className={body}>
              <h2 className={heading}>Frequently asked questions</h2>
              <div className="divide-y divide-slate-200">
                {questions.map(([q, a]) => <details key={q} className="py-3"><summary className="cursor-pointer font-semibold text-slate-900">{q}</summary><p className="mt-2">{a}</p></details>)}
              </div>
            </section>
            <section className={body}>
              <h2 className={heading}>Related calculators</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                <li><Link className={link} href="/tools/compound-interest-calculator">Compound interest calculator</Link> — explore interest accumulation.</li>
                <li><Link className={link} href="/tools/percentage-calculator">Percentage calculator</Link> — calculate fees expressed as percentages.</li>
                <li><Link className={link} href="/tools/break-even-calculator">Break-even calculator</Link> — estimate business cost recovery.</li>
                <li><Link className={link} href="/tools">View all SurelySend tools</Link></li>
              </ul>
              <p className="border-t border-slate-200 pt-4 text-xs text-slate-500">Found a calculation or accessibility issue? <Link className={link} href="/contact">Contact SurelySend</Link>. See also our <Link className={link} href="/disclaimer">disclaimer</Link> and <Link className={link} href="/privacy-policy">privacy policy</Link>.</p>
            </section>
          </article>
          <LiveToolGuide slug="emi-calculator" concise />
        </div>
      </main>
      <SurelySendFooter />
    </>
  );
}
