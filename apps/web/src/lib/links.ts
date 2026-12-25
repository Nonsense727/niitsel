/** Public addresses of the proof behind what the site promises. */
const repository = "https://github.com/Nonsense727/niitsel";
const policy = `${repository}/blob/main/apps/api/tests/policy`;

export const links = {
  code: repository,
  method: `${repository}/blob/main/docs/methodology.md`,
  calculator: `${repository}/blob/main/apps/api/src/niitsel/modules/matching/calculator.py`,
  copyTest: `${repository}/blob/main/apps/web/src/lib/messages.test.ts`,
  noTraceTest: `${policy}/test_answers_leave_no_trace.py`,
  equalTest: `${policy}/test_equal_treatment.py`,
  aggregateTest: `${policy}/test_no_aggregates.py`,
} as const;
