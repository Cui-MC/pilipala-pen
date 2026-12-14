#!/usr/bin/env python3
"""把旧 appid 的词典笔数据迁移到新 appid。

原理：有道词典笔的 storage 落在 per-app 的 preferences.json：
  /userdisk/secondary/miniapp/data/mini_app/pkg/<appid>/data/sharedpreferences/preferences.json
Falcon 应用无法读取别的 appid，所以由本脚本通过 adb 复制登录态、账号、历史等键，
并在新 appid 写入 bili_migrate 标记，应用「我的 → 迁移旧版数据」会显示迁移状态。

用法：
  python tools/migrate-appid.py                 # 默认 8002026091900004 → 8002026121400001
  python tools/migrate-appid.py --dry-run       # 只打印将迁移的键
  python tools/migrate-appid.py --from X --to Y
  ADB=/path/to/adb python tools/migrate-appid.py

迁移前请先在新 appid 应用里启动过一次（确保数据目录存在），迁移期间应用应在后台。
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import time

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_ADB = os.environ.get('ADB') or os.path.join(ROOT, '..', 'env', 'adb', 'adb.exe')
DEFAULT_FROM = '8002026091900004'
DEFAULT_TO = '8002026121400001'

MIGRATED_KEYS = [
    'bvp_session', 'bili_accounts_v1', 'bili_active_account', 'bili_mode',
    'bili_history', 'bili_watch_later', 'bili_favorites', 'bili_fav_folders',
    'bili_offline', 'bili_offline_jobs', 'bvp_settings', 'bili_theme', 'bili_search_recent',
]


def pref_path(appid):
    return '/userdisk/secondary/miniapp/data/mini_app/pkg/%s/data/sharedpreferences/preferences.json' % appid


def run(cmd, timeout=60):
    env = dict(os.environ)
    env['MSYS_NO_PATHCONV'] = '1'
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=env)
    return p.returncode, (p.stdout or '') + (p.stderr or '')


def adb_pull(adb, remote, local):
    code, out = run([adb, 'pull', remote, local], timeout=120)
    return code == 0 and os.path.exists(local), out.strip()


def adb_push(adb, local, remote):
    code, out = run([adb, 'push', local, remote], timeout=120)
    return code == 0, out.strip()


def ensure_device(adb):
    code, out = run([adb, 'devices'])
    lines = [x for x in out.splitlines() if '\tdevice' in x]
    if not lines:
        sys.exit('没有检测到 adb 设备：请连接词典笔并确认 adb devices 有 device 行。')
    return lines[0].split('\t')[0]


def load_local(path):
    with open(path, 'r', encoding='utf-8') as f:
        return json.load(f)


def main():
    ap = argparse.ArgumentParser(description='迁移旧 appid 的词典笔数据')
    ap.add_argument('--adb', default=DEFAULT_ADB, help='adb 可执行文件路径')
    ap.add_argument('--from', dest='src', default=DEFAULT_FROM, help='旧 appid')
    ap.add_argument('--to', dest='dst', default=DEFAULT_TO, help='新 appid')
    ap.add_argument('--dry-run', action='store_true', help='只打印，不写入设备')
    ap.add_argument('--restart', action='store_true', help='迁移后重启新 appid 应用')
    args = ap.parse_args()

    if not os.path.exists(args.adb):
        sys.exit('找不到 adb：%s（可用 --adb 指定或设置 ADB 环境变量）' % args.adb)
    serial = ensure_device(args.adb)
    print('设备：%s' % serial)
    print('迁移：%s → %s' % (args.src, args.dst))

    tmpdir = tempfile.mkdtemp(prefix='pilipala-migrate-')
    src_local = os.path.join(tmpdir, 'from.json')
    dst_local = os.path.join(tmpdir, 'to.json')

    ok, out = adb_pull(args.adb, pref_path(args.src), src_local)
    if not ok:
        sys.exit('拉取旧 appid 的 preferences 失败：\n' + out)
    old = load_local(src_local)
    print('旧 appid 键数：%d' % len(old))

    have_new = False
    ok, out = adb_pull(args.adb, pref_path(args.dst), dst_local)
    if ok:
        new = load_local(dst_local)
        have_new = True
        print('新 appid 键数：%d' % len(new))
    else:
        new = {}
        print('新 appid 尚无 preferences（首次安装即可），将以空数据为基础。')

    moved = []
    for k in MIGRATED_KEYS:
        if k in old:
            new[k] = old[k]
            moved.append(k)
    if not moved:
        sys.exit('旧 appid 中没有可迁移的数据键。')

    new['bili_migrate'] = json.dumps({
        'ready': True,
        'from': args.src,
        'to': args.dst,
        'at': int(time.time() * 1000),
        'keys': moved,
    }, ensure_ascii=False)
    print('将迁移 %d 项：%s' % (len(moved), ', '.join(moved)))

    if args.dry_run:
        print('dry-run：未写入设备。')
        return

    with open(dst_local, 'w', encoding='utf-8') as f:
        json.dump(new, f, ensure_ascii=False)

    run([args.adb, 'shell', 'mkdir -p %s' % os.path.dirname(pref_path(args.dst))])
    ok, out = adb_push(args.adb, dst_local, pref_path(args.dst))
    if not ok:
        sys.exit('写入新 appid 失败：\n' + out)
    run([args.adb, 'shell', 'chmod 666 %s' % pref_path(args.dst)])
    print('已写入设备。')

    if args.restart:
        run([args.adb, 'shell', 'kill -9 $(pidof miniapp) 2>/dev/null'], timeout=30)
        time.sleep(5)
        code, out = run([args.adb, 'shell', 'miniapp_cli start %s index' % args.dst])
        print('重启应用：%s' % out.strip())
    else:
        print('请切到桌面后重新打开应用，或在应用内「我的 → 迁移旧版数据」查看状态。')


if __name__ == '__main__':
    main()
