export type SipPlan = {
  monthly: number;
  years: number;
  annualReturn: number;
  stepUp: number;
  inflation: number;
  initial: number;
  timing: "start" | "end";
};

export type SipRow = {
  month: number;
  contribution: number;
  invested: number;
  value: number;
  gain: number;
  realValue: number;
};

export function projectSip(plan: SipPlan) {
  const { monthly, years, annualReturn, stepUp, inflation, initial, timing } = plan;
  if (![monthly, years, annualReturn, stepUp, inflation, initial].every(Number.isFinite) ||
      monthly < 0 || monthly > 1e8 || initial < 0 || initial > 1e9 ||
      !Number.isInteger(years) || years < 1 || years > 50 ||
      annualReturn < -99 || annualReturn > 100 || stepUp < 0 || stepUp > 100 ||
      inflation < 0 || inflation > 30 || !["start", "end"].includes(timing)) {
    throw new RangeError("Invalid SIP assumptions.");
  }
  const rate = Math.expm1(Math.log1p(annualReturn / 100) / 12);
  const inflationLog = Math.log1p(inflation / 100);
  let value = initial;
  let invested = initial;
  let contribution = monthly;
  const rows: SipRow[] = [];
  for (let month = 1; month <= years * 12; month++) {
    if (month > 1 && (month - 1) % 12 === 0) contribution *= 1 + stepUp / 100;
    invested += contribution;
    value = timing === "start"
      ? (value + contribution) * (1 + rate)
      : value * (1 + rate) + contribution;
    rows.push({
      month, contribution, invested, value,
      gain: value - invested,
      realValue: value * Math.exp(-inflationLog * month / 12),
    });
  }
  const last = rows[rows.length - 1];
  return { ...last, initial, totalContributions: invested - initial, rows,
    annual: rows.filter(row => row.month % 12 === 0) };
}

export function monthlyForGoal(plan: Omit<SipPlan, "monthly">, target: number, inTodaysMoney: boolean) {
  if (!Number.isFinite(target) || target <= 0 || target > 1e10) throw new RangeError("Invalid goal.");
  const futureTarget = inTodaysMoney ? target * Math.pow(1 + plan.inflation / 100, plan.years) : target;
  const initialValue = projectSip({ ...plan, monthly: 0 }).value;
  const factor = projectSip({ ...plan, initial: 0, monthly: 1 }).value;
  const monthly = Math.ceil(Math.max(0, (futureTarget - initialValue) / factor));
  return { futureTarget, monthly, initialValue };
}

export function sipCsv(rows: SipRow[]) {
  return [
    "Month,Monthly contribution (INR),Total invested including initial (INR),Projected value (INR),Projected gain or loss (INR),Value in today's rupees (INR)",
    ...rows.map(row => [row.month, row.contribution.toFixed(2), row.invested.toFixed(2),
      row.value.toFixed(2), row.gain.toFixed(2), row.realValue.toFixed(2)].join(",")),
  ].join("\r\n");
}
