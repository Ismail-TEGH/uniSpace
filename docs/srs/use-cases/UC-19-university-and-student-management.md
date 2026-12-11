# UC-19: University and Student Management

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-19 | |
|---|---|---|
| Use Case Name | UC_University and Student Management | |
| Actors | Central Admin | |
| Description | This use case lets the admin manage universities and approved email domains, control student accounts and set the welcome bonus. | |
| Precondition | Admin is logged in. | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. Admin adds, edits or deactivates a university and its approved email domains. | 2. System saves the change; only active domains allow registration. |
| | 3. Admin searches students and suspends or reactivates an account. | 4. System updates the status; suspended students cannot log in. |
| | 5. Admin sets the welcome bonus amount. | 6. System saves the setting for future students only and writes the audit log. |
| Alternate Flows | Domain already exists → system shows an error. | |
| Postconditions | Universities, domains, student status and settings are updated. | |
