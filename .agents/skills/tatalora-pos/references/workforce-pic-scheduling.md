# Workforce, PIC & Scheduling

## 1. Employee & HR Integration
- Reuse Tatalora's existing `User` / HR employee domain; support multi-outlet assignment, job role, cashier PIN (hashed), and active/suspended status.

## 2. Person in Charge (PIC)
- Support Primary, Backup, and Temporary PIC at Outlet, Shift, Terminal, and Approval levels.
- PIC assignment grants operational/approval authority (e.g., void, refund, discrepancy) within configured thresholds—never unrestricted system admin access.
- Log all PIC handovers and effective periods.

## 3. Scheduling & Attendance
- Keep HR work schedules (`hr/shift`), attendance (clock-in/out, breaks), and cashier `PosShift` separate but linked.
- Support shift templates, recurring/overnight shifts, conflict detection, and planned vs. actual hours.
