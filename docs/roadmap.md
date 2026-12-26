# Implementation status

This repository is an early development workspace, not a production-ready release.

| Phase | Status | Notes |
| --- | --- | --- |
| 6 Diagnostics | Implemented | Stable codes, paths, expected/received values, accumulated issues. |
| 7 Strict objects | Implemented | Opt in per object with `.strict()`; nested strict schemas work. |
| 8 Core hardening | Partial | Ordinary invalid values are handled. Number accepts `NaN`/infinity; objects accept non-array object instances. |
| 9 Distribution | Partial | ESM output and declarations configured; CommonJS output and packed-package tests remain. |
| 10 Express | Partial | `res.json()` wrapper forwards failures to `next(error)`; integration tests and runtime compatibility matrix remain. |
| 11 Client | Partial | Framework-independent helper; integration tests remain. |
| 12 Integration tests | Not complete | Built-package workflows remain. |
| 13 MERN demo | Not complete | Existing example is only a placeholder package. |
| 14 Documentation | Partial | Root usage guide exists; detailed API and integration documentation remain. |
| 15 CI/CD | Not complete | No workflow configured. |
| 16 Publishing prep | Partial | Package metadata and license exist; package-name availability and npm pack verification remain. |
| 17 Showcase | Not started | No website exists. |
