# ShiftPilot Test Suite

## How to Run
```bash
npm install vitest jsdom @vue/test-utils
npm test
```

## Test Coverage

### app.test.js
- Tests the ShiftBoard component for core functionality
- Verifies drag-and-drop shift reassignment works correctly
- Ensures real-time updates are properly handled
- Validates shift swap request workflow
- Confirms multi-language (English/Spanish) display

### api.test.js
- Tests Supabase RLS policies for tenant isolation
- Validates input sanitization in shift swap requests
- Verifies security of RPC functions (payroll calculation)
- Tests SSRF protection in data importer function
- Ensures API keys are not exposed in client-side code

## Security Focus
All tests include security validation:
- Row Level Security enforcement
- Input validation and sanitization
- Secure API key handling
- SSRF protection
- Tenant data isolation

The test suite follows ShiftPilot's security-first approach with emphasis on preventing data leakage and unauthorized access.