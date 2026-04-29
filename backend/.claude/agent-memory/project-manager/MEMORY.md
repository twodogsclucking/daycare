# Memory Index

- [Lint convention: avoid synchronous setState resets at top of useEffect](feedback_useeffect_resets.md) — Next.js 16 / React 19 lints synchronous setState at the top of a useEffect body
- [Backend convention: 404-over-403 with combined error strings](project_combined_404_strings.md) — both "not found" and "no claim" return the same error body to prevent existence leaks
- [payment.controller.ts does not exist](project_no_payment_controller.md) — recurring dev misread; payment data lives in invoice + qpayCallback controllers
- [Test file suffix-prefix scheme](project_test_suffix_prefixes.md) — list of already-claimed prefixes; pick a fresh one per new test file
