/** Fixed-rate, monthly reducing-balance loan; upfront fee is not financed. */
export type Loan = {
  principal: number;
  annualRate: number;
  months: number;
  fee: number;
  extra: number;
};

export type Payment = {
  period: number;
  payment: number;
  principal: number;
  interest: number;
  extra: number;
  balance: number;
};

export function calculateLoan(loan: Loan) {
  const { principal, annualRate, months, fee, extra } = loan;
  if (![principal, annualRate, months, fee, extra].every(Number.isFinite) ||
      principal < 1 || principal > 1e9 || annualRate < 0 || annualRate > 60 ||
      !Number.isInteger(months) || months < 1 || months > 600 ||
      fee < 0 || fee > principal || extra < 0 || extra > principal) {
    throw new RangeError("Invalid loan details.");
  }

  const rate = annualRate / 1200;
  const emi = rate === 0
    ? principal / months
    : principal * rate / -Math.expm1(-months * Math.log1p(rate));
  let balance = principal;
  let totalInterest = 0;
  let totalExtra = 0;
  const schedule: Payment[] = [];

  for (let month = 1; month <= months && balance > 0; month++) {
    const interest = balance * rate;
    const regular = month === months ? balance : Math.min(balance, Math.max(0, emi - interest));
    const additional = Math.min(extra, Math.max(0, balance - regular));
    const paid = regular + additional;
    balance = Math.max(0, balance - paid);
    if (balance < 1e-8) balance = 0;
    totalInterest += interest;
    totalExtra += additional;
    schedule.push({
      period: month, payment: paid + interest, principal: paid,
      interest, extra: additional, balance,
    });
  }

  return {
    emi, schedule, totalInterest, totalExtra,
    totalRepayment: principal + totalInterest,
    totalOutlay: principal + totalInterest + fee,
    monthsPaid: schedule.length,
  };
}

export function annualSchedule(rows: Payment[]): Payment[] {
  const years: Payment[] = [];
  for (const row of rows) {
    const year = Math.ceil(row.period / 12);
    let total = years[year - 1];
    if (!total) {
      total = { period: year, payment: 0, principal: 0, interest: 0, extra: 0, balance: 0 };
      years.push(total);
    }
    total.payment += row.payment;
    total.principal += row.principal;
    total.interest += row.interest;
    total.extra += row.extra;
    total.balance = row.balance;
  }
  return years;
}

export function scheduleCsv(rows: Payment[]): string {
  return [
    "Month,Payment (INR),Principal (INR),Interest (INR),Extra principal (INR),Closing balance (INR)",
    ...rows.map(row => [
      row.period, row.payment.toFixed(2), row.principal.toFixed(2),
      row.interest.toFixed(2), row.extra.toFixed(2), row.balance.toFixed(2),
    ].join(",")),
  ].join("\r\n");
}
