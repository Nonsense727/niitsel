/** Public addresses of the proof behind what the site promises. */
const repository = "https://github.com/Nonsense727/niitsel";

export const links = {
  code: repository,
  method: `${repository}/blob/main/docs/methodology.md`,
  calculator: `${repository}/blob/main/apps/api/src/niitsel/modules/matching/calculator.py`,
  noTrace: `${repository}/blob/main/apps/api/tests/policy/test_answers_leave_no_trace.py`,
} as const;
