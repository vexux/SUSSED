const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

// Windows mode bits do not describe NTFS access. Install the DACL at creation.
// Existing ACLs may be managed by the operator; refuse broad access without replacing them.
const windowsAcl = `
$ErrorActionPreference = 'Stop'
$dir = $env:SUSSED_BATCH_DIRECTORY
$me = [Security.Principal.WindowsIdentity]::GetCurrent().User
$trusted = @($me.Value, 'S-1-5-18', 'S-1-5-32-544')
if (-not [IO.Directory]::Exists($dir)) {
  if ($env:SUSSED_BATCH_CREATE -ne '1') { exit 2 }
  $acl = New-Object Security.AccessControl.DirectorySecurity
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($sid in $trusted) {
    $identity = [Security.Principal.SecurityIdentifier]::new($sid)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
      $identity, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
  }
  [void][IO.Directory]::CreateDirectory($dir, $acl)
}
$names = @($dir)
foreach ($suffix in '', '-journal', '-wal', '-shm') {
  $file = [IO.Path]::Combine($dir, 'workspace.sqlite' + $suffix)
  if ([IO.File]::Exists($file)) { $names += $file }
}
foreach ($name in $names) {
  $acl = Get-Acl -LiteralPath $name
  $rules = $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
  if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin $trusted -or !$rules.Count) { exit 2 }
  foreach ($rule in $rules) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted) { exit 2 }
  }
  if ($name -eq $dir -and !($rules | Where-Object {
    $_.AccessControlType -eq 'Allow' -and ($_.InheritanceFlags -band [Security.AccessControl.InheritanceFlags]::ObjectInherit)
  })) { exit 2 }
}
`;

function checkWindowsPermissions(dir, create) {
  const shell = path.join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  try {
    execFileSync(shell, ["-NoProfile", "-NonInteractive", "-Command", windowsAcl], {
      env: { ...process.env, SUSSED_BATCH_DIRECTORY: dir, SUSSED_BATCH_CREATE: create ? "1" : "0" }, windowsHide: true, stdio: "pipe", timeout: 10000,
    });
  } catch {
    throw Object.assign(new Error("Cannot verify a private batch workspace. Check NTFS ownership and restrict access to your account, SYSTEM and Administrators."), { status: 409 });
  }
}

function restrictPosix(name, directory) {
  const flags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW |
    (directory ? fs.constants.O_DIRECTORY : fs.constants.O_NONBLOCK);
  const fd = fs.openSync(name, flags);
  try {
    const stat = fs.fstatSync(fd);
    if (stat.uid !== process.getuid() || (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1))
      throw Object.assign(new Error("Unsafe batch workspace ownership or file type."), { status: 409 });
    const mode = directory ? 0o700 : 0o600;
    if ((stat.mode & mode) !== mode)
      throw Object.assign(new Error("Batch workspace owner permissions need manual review."), { status: 409 });
    if ((stat.mode & 0o7777) !== mode) fs.fchmodSync(fd, mode);
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { checkWindowsPermissions, restrictPosix };
