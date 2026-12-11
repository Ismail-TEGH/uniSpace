# UC-04: Role and University Access Control

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-04

**Use Case Name**
UC_Role and University Access Control

**Actors**
Student, Central Admin

**Description**
This use case enforces user roles and keeps every student inside their own university on every request.

**Precondition**
User is logged in. / Roles (Student, Central Admin) are defined.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. User requests a page, data or action.  →  2. System reads the role and university from the session.
- 3. User views or changes a record.  →  4. System checks role permissions, filters the data by university, and grants or denies the action.

**Alternate Flows**
Student tries to open an admin feature → access is denied. / Record belongs to another university → system behaves as if the record was not found.

**Postconditions**
Only permitted data is returned or changed.
