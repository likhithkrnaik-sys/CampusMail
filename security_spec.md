# CampusMail Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Tenant & PII Isolation**: Every document in `/users/{userId}/emails/{emailId}`, `/users/{userId}/corrections/{correctionId}`, and `/users/{userId}/preferences/{prefId}` can only be read, listed, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId` AND where the payload's `ownerId == request.auth.uid`.
2. **Strict Key & Schema Blueprint**: All creates and updates must pass `isValidCampusEmail`, `isValidUserCorrection`, or `isValidUserPreferences` with exact `hasAll` and `hasOnly` key checks, string `.size()` boundaries, enum constraints, and `^[a-zA-Z0-9_\-]+$` ID regex validation.
3. **Immutable & Temporal Fields**: `id`, `ownerId`, and `createdAt` are immutable on update; `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Secure List Queries**: Every `allow list` rule explicitly verifies `isSignedIn() && userId == request.auth.uid && resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Payloads

1. **Payload 1 (Identity Spoofing on Email Create)**: Authenticated as `user_A`, attempting to create `/users/user_A/emails/em_1` with `ownerId: "user_B"`. -> `PERMISSION_DENIED`
2. **Payload 2 (Cross-Tenant Read/PII Leak)**: Authenticated as `user_A`, attempting `get` on `/users/user_B/emails/em_1`. -> `PERMISSION_DENIED`
3. **Payload 3 (Unverified Email Write)**: Authenticated as `user_A` with `email_verified: false`, attempting to create `/users/user_A/emails/em_1`. -> `PERMISSION_DENIED`
4. **Payload 4 (Shadow Field Injection on Create)**: Creating `/users/user_A/emails/em_1` with an extra field `isAdminOverride: true`. -> `PERMISSION_DENIED`
5. **Payload 5 (Shadow Field Injection on Update)**: Updating `/users/user_A/emails/em_1` with an unauthorized key `body: "hacked"` or `ghostKey: 123`. -> `PERMISSION_DENIED`
6. **Payload 6 (ID Poisoning Attack)**: Creating `/users/user_A/emails/invalid$id!@#` with non-alphanumeric characters or >128 chars. -> `PERMISSION_DENIED`
7. **Payload 7 (Resource Exhaustion / 1MB String)**: Creating `/users/user_A/emails/em_1` with `subject` of 5,000 characters (exceeds maxLength 500). -> `PERMISSION_DENIED`
8. **Payload 8 (Invalid Priority Enum)**: Updating `/users/user_A/emails/em_1` with `priority: "SUPER_CRITICAL"`. -> `PERMISSION_DENIED`
9. **Payload 9 (Immortal Field Mutation)**: Updating `/users/user_A/emails/em_1` by changing `createdAt` or `ownerId`. -> `PERMISSION_DENIED`
10. **Payload 10 (Forged Client Timestamp)**: Creating `/users/user_A/emails/em_1` with `createdAt` not equal to `request.time`. -> `PERMISSION_DENIED`
11. **Payload 11 (Unauthorized List Query Scraping)**: Authenticated as `user_A`, attempting `list` on `/users/user_B/emails`. -> `PERMISSION_DENIED`
12. **Payload 12 (Correction Immutability Violation)**: Attempting to `update` an existing `/users/user_A/corrections/corr_1` audit record. -> `PERMISSION_DENIED`
