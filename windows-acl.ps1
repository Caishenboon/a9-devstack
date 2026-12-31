#requires -Version 5.1
param([Parameter(Mandatory=$true)][ValidateSet('probe','create','verify')][string]$Mode)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
try {
    if ($PSVersionTable.PSEdition -ne 'Desktop') { throw 'Desktop PowerShell 5.1 required' }
    $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
    $sid = $identity.User
    $principal = [System.Security.Principal.WindowsPrincipal]::new($identity)
    if (!$identity.IsAuthenticated -or $identity.IsSystem -or $identity.IsGuest -or
        $principal.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Standard user required'
    }
    $parent = [Environment]::GetFolderPath('LocalApplicationData')
    if (!$parent -or $parent -notmatch '^[a-zA-Z]:\\' -or
        ![string]::Equals($parent, $env:LOCALAPPDATA, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Local profile mismatch'
    }
    $dir = [IO.Path]::Combine($parent,'Workflow-Operator-rc5')
    $vol = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($dir))
    if ($vol.DriveType -ne 'Fixed' -or $vol.DriveFormat -ne 'NTFS') { throw 'Local NTFS required' }
    $trusted = @($sid.Value,'S-1-5-18','S-1-5-32-544','S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464')
    $sidType = [System.Security.Principal.SecurityIdentifier]
    function Assert-Plain([System.IO.FileSystemInfo]$Entry) {
        $Entry.Refresh()
        if (!$Entry.Exists -or ($Entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw 'Missing object or reparse point'
        }
    }
    function Read-SafeAcl([System.IO.FileSystemInfo]$Entry) {
        Assert-Plain $Entry
        $security = $Entry.GetAccessControl()
        $raw = [System.Security.AccessControl.RawSecurityDescriptor]::new($security.GetSecurityDescriptorBinaryForm(),0)
        if ($null -eq $raw.DiscretionaryAcl -or !$security.AreAccessRulesCanonical) { throw 'Ambiguous ACL' }
        return $security
    }
    $cursor = [IO.DirectoryInfo]::new($parent)
    while ($null -ne $cursor) {
        $a = Read-SafeAcl $cursor
        if ($a.GetOwner($sidType).Value -notin $trusted) { throw 'Untrusted ancestor owner' }
        foreach ($rule in $a.GetAccessRules($true,$true,$sidType)) {
            if ($rule.AccessControlType -ne 'Allow' -or $rule.IdentityReference.Value -in $trusted -or
                ($rule.PropagationFlags -band [Security.AccessControl.PropagationFlags]::InheritOnly)) { continue }
            # DELETE_CHILD, DELETE, WRITE_DAC, WRITE_OWNER. Reject foreign creation in LocalAppData too.
            $mask = 0xD0040
            if ($cursor.FullName -eq $parent) { $mask = $mask -bor 6 }
            if (([int]$rule.FileSystemRights -band $mask) -ne 0) { throw 'Unsafe ancestor rights' }
        }
        $cursor = $cursor.Parent
    }
    function Assert-Private([IO.FileSystemInfo]$Entry,[bool]$IsRoot) {
        $a = Read-SafeAcl $Entry
        if ($a.GetOwner($sidType).Value -ne $sid.Value) { throw 'Foreign owner' }
        if ($IsRoot -and !$a.AreAccessRulesProtected) { throw 'Inherited state root' }
        $rules = @($a.GetAccessRules($true,$true,$sidType))
        $raw = [Security.AccessControl.RawSecurityDescriptor]::new($a.GetSecurityDescriptorBinaryForm(),0)
        if ($rules.Count -ne 1 -or $raw.DiscretionaryAcl.Count -ne 1) { throw 'Unexpected ACE count' }
        $r = $rules[0]
        if ($r.IdentityReference.Value -ne $sid.Value -or $r.AccessControlType -ne 'Allow' -or
            $r.FileSystemRights -ne [Security.AccessControl.FileSystemRights]::FullControl -or
            $r.PropagationFlags -ne [Security.AccessControl.PropagationFlags]::None -or
            $raw.DiscretionaryAcl[0].AceType -ne [Security.AccessControl.AceType]::AccessAllowed) {
            throw 'State access must be exclusively granted to this SID'
        }
        if ($Entry -is [IO.DirectoryInfo]) {
            if ([int]$r.InheritanceFlags -ne 3) { throw 'No safe inheritance' }
            foreach ($child in $Entry.GetFileSystemInfos()) { Assert-Private $child $false }
        }
    }
    Add-Type -AssemblyName System.Security
    $scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
    $plain = [Text.Encoding]::UTF8.GetBytes('local-operator/1|' + $sid.Value + '|' + $dir + '|' + [Environment]::MachineName)
    $seal = [IO.Path]::Combine($dir,'profile.seal')
    if ($Mode -eq 'create') {
        if ([IO.Directory]::Exists($dir) -or [IO.File]::Exists($dir)) { throw 'Refuse adoption' }
        $acl = [Security.AccessControl.DirectorySecurity]::new()
        $acl.SetOwner($sid)
        $acl.SetAccessRuleProtection($true,$false)
        $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit, ObjectInherit','None','Allow'))
        $created = [IO.Directory]::CreateDirectory($dir,$acl)
        Assert-Private $created $true
        if ($created.GetFileSystemInfos().Length -ne 0) { throw 'Not empty' }
        $blob = [Security.Cryptography.ProtectedData]::Protect($plain,$null,$scope)
        $stream = [IO.File]::Open($seal,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
        try { $stream.Write($blob,0,$blob.Length); $stream.Flush($true) } finally { $stream.Dispose() }
    }
    if ($Mode -ne 'probe' -or [IO.Directory]::Exists($dir) -or [IO.File]::Exists($dir)) {
        Assert-Private ([IO.DirectoryInfo]::new($dir)) $true
        if (([IO.FileInfo]::new($seal)).Length -gt 8192) { throw 'Invalid profile marker' }
        $read = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($seal),$null,$scope)
        if ([Convert]::ToBase64String($read) -cne [Convert]::ToBase64String($plain)) { throw 'Profile mismatch' }
    }
    [Console]::Out.WriteLine('ACL_OK_V1')
} catch {
    [Console]::Error.WriteLine('ACL_BLOCKED: ' + $_.Exception.Message)
    exit 2
}
