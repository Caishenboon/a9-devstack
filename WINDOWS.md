# Native Windows trial · not yet verified on Windows

The tested platform remains Linux. The Windows entry points are candidates for a supervised test, not a claim of compatibility. No WSL, service, account change, installer, PowerShell module installation, npm install or registry edits. No code-signing certificate is included.

## Preconditions

Use an authorized, non-elevated Windows x64 account, trusted local NTFS profile, Windows PowerShell 5.1 Desktop with existing permission to run the reviewed script, and a trusted x64 Node.js 24 executable with node:sqlite. If Node is not in PATH, set WORKFLOW_NODE in the current command prompt to the absolute path of an existing trusted node.exe. Do not install a second runtime for this package. Optional Git 2.39+ is for external repository operations. Git is not used for the workbench ledger.

1. Verify the delivered archive digest independently using Get-FileHash -Algorithm SHA256, extract once to a new trusted user-only directory, and review the scripts. Do not execute from downloads, shared storage, a repository or a synchronized folder.
2. Run CHECK.cmd first. This reads dependency versions, checks package files and tests the current profile. It does not initialize a new state directory. It cannot establish that an untested host will pass the creation check. If a local execution policy or downloaded-file marker prevents script execution, stop. Do not bypass policy or run elevated.
3. Run START.cmd only for an authorized trial. First launch creates a private state directory at %LOCALAPPDATA%\Workflow-Operator-rc5. This is the only native state root. An existing directory requires the original DPAPI profile marker, format marker, private ACL and registry. The server binds 127.0.0.1 on a random port after a successful ledger check. Open the complete URL in the same machine's browser. Keep the temporary URL private.
4. Stop in that console with q then Enter or Ctrl+C. A closed browser tab does not stop the process. Never stop unrelated Node processes. Confirm the old URL no longer serves requests. Reopen START.cmd and use its newly printed URL.
5. For authorized CLI access set the state variable to the same path. In PowerShell, use $S = Join-Path $env:LOCALAPPDATA 'Workflow-Operator-rc5' and node operate.mjs list "$S". A missing or alternate root does not authorize migration.

## What the gate checks

A fixed PowerShell script runs via the Windows system binary with no profile, no policy override and a timeout. It compares the known LocalApplicationData path, requires a fixed NTFS drive, rejects elevated/guest/system contexts and checks ancestors for reparse points, untrusted owners and destructive foreign permissions. It creates a new directory with a protected DACL at creation time. Its single user-SID full-control ACE must propagate to files and directories. All existing descendants must have the current owner, a single matching ACE, no reparse points and no hard-linked files. A DPAPI CurrentUser marker includes the profile location and machine name. The marker is not encryption of the ledger or a signature over its contents.

The host checks again at CLI access. Any ambiguous configuration, mismatched account, redirected profile, renamed host, invalid marker, damaged file, incompatible filesystem or timeout is a refusal. Do not grant Everyone, modify inherited rights, rewrite the marker, clear execution policy, copy a working registry or turn off the check. No automatic repair. The account, admins, trusted binaries and local environment remain a trust boundary. The checks cannot detect all privileged tampering, same-user attacks or rollback.

## Required real-machine checks before broader use

- On an authorized test account confirm version output, non-elevated startup, real owner SID, protected DACL and inherited file permissions. Check the active server listens on loopback only.
- With no live project, confirm stop, restart, original state retention, invalidation of the old browser token and both UI themes. Check resource usage. Default shell policy and actual NTFS inheritance remain unverified.
- In disposable test profiles only, verify rejection for a foreign account, extra read ACE, junction, alternate state path, corrupt marker and incompatible storage. Do not modify any real state ACL for a test. Do not attach genuine work until these checks pass.
- If the Windows trial cannot pass, retain the separately tested Linux path in its existing environment. Do not move a live database to Linux or install WSL as a fallback without authorization.
