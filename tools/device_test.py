"""Run read-only playback/account checks on a connected pen, preserving preferences.

python tools/device_test.py --package 劈里啪啦-X7.amr --restart --hold 60
Native-library updates require --restart. This restarts the miniapp host.
No comments, likes or favorite changes are submitted by the test.
"""
import argparse
import datetime
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import time
import zipfile

ROOT = Path(__file__).resolve().parent.parent
APPID = '8002026121400001'
ADB = os.environ.get('BILI_ADB') or os.environ.get('ADB') or shutil.which('adb')


def adb(*args):
    result = subprocess.run([ADB, *args], capture_output=True, timeout=35)
    output = result.stdout.decode('utf-8', 'replace').replace('\r', '')
    if result.returncode:
        raise RuntimeError('ADB command failed: ' + result.stderr.decode('utf-8', 'replace')[:180])
    return output


def shell(command):
    return adb('shell', command)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--package', type=Path)
    parser.add_argument('--restart', action='store_true')
    parser.add_argument('--hold', type=int, default=60)
    parser.add_argument('--bvid', default='')
    args = parser.parse_args()
    if not ADB:
        raise RuntimeError('adb not found; set BILI_ADB or add adb to PATH')
    machine = shell('uname -m').strip()
    print('Device architecture:', machine, flush=True)
    if args.package:
        with zipfile.ZipFile(args.package) as package:
            for name in package.namelist():
                if name.endswith('.so'):
                    data = package.read(name)
                    expected = 183 if machine == 'aarch64' else 40
                    if data[:4] != b'\x7fELF' or struct.unpack_from('<H', data, 18)[0] != expected:
                        raise RuntimeError('Native architecture mismatch: ' + name)
    remote = None
    for base in ['/userdisk/secondary', '/userdisk', '/userdata']:
        candidate = base + '/miniapp/data/mini_app/pkg/' + APPID
        if 'yes' in shell('test -d ' + candidate + '/a -o -d ' + candidate + '/b && echo yes'):
            remote = candidate + '/data/sharedpreferences/preferences.json'
            break
    if not remote:
        raise RuntimeError('Installed app preference directory not found')
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    private = ROOT / '.deploy'
    private.mkdir(exist_ok=True)
    backup = private / ('device-prefs-' + stamp + '.json')
    adb('pull', remote, str(backup))
    original = json.loads(backup.read_text(encoding='utf-8'))
    shell('miniapp_cli start 8080222437664451')
    if args.package:
        adb('push', str(args.package.resolve()), '/tmp/pilipala-device-test.amr')
        installed = shell('miniapp_cli install /tmp/pilipala-device-test.amr')
        if not re.search(r'"ret"\s*:\s*0', installed):
            raise RuntimeError('Package installation failed')
    if args.restart:
        shell('kill -9 $(pidof miniapp)')
    evidence = ROOT / 'profiles' / 'evidence' / stamp
    evidence.mkdir(parents=True, exist_ok=True)
    merged = dict(original)
    seed = {'version': 1, 'enabled': True, 'playbackOnly': True, 'holdMs': max(15, args.hold) * 1000}
    if re.fullmatch(r'BV[0-9A-Za-z]{10}', args.bvid):
        seed['bvid'] = args.bvid
    merged['bili_autotest'] = json.dumps(seed)
    temporary = private / 'device-test-merged.json'
    temporary.write_text(json.dumps(merged, ensure_ascii=False), encoding='utf-8')
    adb('push', str(temporary), remote)

    def safe_logs():
        return shell("grep -h '\\[bili\\]' /userdata/applog/DictPen_*.log | tail -n 120").splitlines()

    seen = set(safe_logs())
    captured = []
    passed = False
    try:
        deadline = time.monotonic() + 70
        while time.monotonic() < deadline:
            if re.search(r'"ret"\s*:\s*0', shell('miniapp_cli start ' + APPID + ' index')):
                break
            time.sleep(2)
        else:
            raise RuntimeError('Miniapp host not ready after restart')
        deadline = time.monotonic() + max(15, args.hold) + 130
        while time.monotonic() < deadline:
            fresh = [line for line in safe_logs() if line not in seen]
            seen.update(fresh)
            captured.extend(fresh)
            for line in fresh:
                if 'DEVICECHECK' in line:
                    print(line, flush=True)
            if any('DEVICECHECK FAIL' in line for line in fresh):
                raise RuntimeError('Device playback check failed; see evidence log')
            if any('DEVICECHECK PASS' in line for line in fresh):
                passed = True
                break
            time.sleep(2)
        if not passed:
            raise RuntimeError('Device check timed out')
    finally:
        (evidence / 'playback.log').write_text('\n'.join(captured), encoding='utf-8')
        shell('miniapp_cli capture /tmp/pilipala-device-final.png')
        adb('pull', '/tmp/pilipala-device-final.png', str(evidence / 'final.png'))
        # Merge only the test key back: keep new history, refreshed cookies and user settings.
        adb('pull', remote, str(temporary))
        latest = json.loads(temporary.read_text(encoding='utf-8'))
        if 'bili_autotest' in original:
            latest['bili_autotest'] = original['bili_autotest']
        else:
            latest.pop('bili_autotest', None)
        temporary.write_text(json.dumps(latest, ensure_ascii=False), encoding='utf-8')
        adb('push', str(temporary), remote)
        print('Evidence:', evidence, flush=True)
    print('Device check PASS; account-changing operations were not performed', flush=True)


if __name__ == '__main__':
    main()
