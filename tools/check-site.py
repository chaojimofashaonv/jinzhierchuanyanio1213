#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""yanio 静态站点检查（不构建、无依赖）。

用法：
    python tools/check-site.py

检查项：
1. 三个入口 HTML 引用的本地资源都存在（大小写敏感：GitHub Pages 跑在 Linux 上）
2. 没有以 / 开头的绝对路径（项目站点在 /<repo>/ 子路径下会 404）
3. manifest.webmanifest 的图标存在，version.json / manifest 能被解析
4. JS 语法（本机有 node 时逐个 node --check）
5. 运行时不引用 _legacy/
6. 代码里用到的 yanio.* 存储键都在 AGENTS.md「数据键」表里登记

退出码：0 通过，1 失败。CI 只跑这一条命令。
"""
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Windows 控制台默认 GBK，输出中文/符号会崩；统一成 UTF-8。
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ENTRIES = ['index.html', 'views/chat/index.html', 'views/phone/index.html']
SKIP_DIRS = {'_legacy', '.git', '.zcode', 'node_modules', '__pycache__'}
TEXT_SUFFIXES = ('.html', '.js', '.css', '.json', '.webmanifest', '.md')
EXTERNAL = ('http:', 'https:', '//', 'data:', 'mailto:', 'tel:', 'javascript:')

problems = []


def rel(path):
    return os.path.relpath(path, ROOT).replace(os.sep, '/')


def read(rel_path):
    with open(os.path.join(ROOT, rel_path), encoding='utf-8') as fh:
        return fh.read()


def project_files(suffixes=None):
    """遍历参与构建/运行的文本文件（跳过本地归档与工具目录）。"""
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        for name in sorted(filenames):
            if suffixes and not name.endswith(tuple(suffixes)):
                continue
            yield os.path.join(dirpath, name)


def exists_exact(rel_path):
    """逐段比对大小写（Windows 的 os.path.exists 不区分大小写，会漏报）。"""
    cur = ROOT
    for part in rel_path.split('/'):
        if part in ('', '.'):
            continue
        if part == '..' or not os.path.isdir(cur):
            return False
        try:
            names = os.listdir(cur)
        except OSError:
            return False
        if part not in names:
            return False
        cur = os.path.join(cur, part)
    return os.path.isfile(cur)


def check_refs():
    entry = None
    for entry in ENTRIES:
        if not os.path.isfile(os.path.join(ROOT, entry)):
            problems.append('缺少入口文件：%s' % entry)
            continue
        base = os.path.dirname(entry)
        text = read(entry)

        for m in re.finditer(r'(?:src|href)\s*=\s*"([^"]*)"', text):
            url = m.group(1).strip()
            if not url or url.startswith(('#',) + EXTERNAL):
                continue
            path = url.split('?')[0].split('#')[0]
            if not path:
                continue
            if path.startswith('/'):
                problems.append('%s: 绝对路径 %s（项目站点子路径下会 404）' % (entry, url))
                continue
            target = os.path.normpath(os.path.join(base, path)).replace(os.sep, '/')
            if target.startswith('../') or not exists_exact(target):
                problems.append('%s: 引用不存在或越界 %s' % (entry, url))

        # 路由脚本里拼出来的内部视图地址（'views/chat/index.html?v=...'）
        for m in re.finditer(r"['\"](views/[^'\"]+)['\"]", text):
            path = m.group(1).split('?')[0]
            if not exists_exact(path):
                problems.append('%s: 路由引用不存在 %s' % (entry, m.group(1)))


def check_manifest():
    for name in ('manifest.webmanifest', 'version.json'):
        path = os.path.join(ROOT, name)
        if not os.path.isfile(path):
            problems.append('缺少 %s' % name)
            continue
        try:
            with open(path, encoding='utf-8') as fh:
                data = json.load(fh)
        except Exception as exc:  # noqa: BLE001 - 直接把解析错误报出来
            problems.append('%s 不是合法 JSON：%s' % (name, exc))
            continue
        if name == 'manifest.webmanifest':
            for icon in data.get('icons', []):
                src = str(icon.get('src', '')).split('?')[0]
                if src and not exists_exact(src):
                    problems.append('manifest.webmanifest: 图标不存在 %s' % src)


def check_js_syntax():
    node = shutil.which('node')
    if not node:
        print('· 跳过 JS 语法检查（没有 node）')
        return
    failed = 0
    for path in project_files(('.js',)):
        try:
            r = subprocess.run([node, '--check', path], capture_output=True, text=True, timeout=30)
        except Exception as exc:  # noqa: BLE001
            problems.append('%s: node --check 无法执行（%s）' % (rel(path), exc))
            failed += 1
            continue
        if r.returncode != 0:
            msg = (r.stderr or r.stdout or '').strip().splitlines()
            detail = msg[0] if msg else '语法错误'
            problems.append('%s: %s' % (rel(path), detail))
            failed += 1
    if not failed:
        print('· JS 语法检查通过')


def check_legacy():
    for path in project_files(TEXT_SUFFIXES):
        name = rel(path)
        if name.startswith(('AGENTS.md', 'FILEMAP.md', 'README.md', 'docs/')):
            continue  # 文档里提到 _legacy 是正常的
        try:
            text = open(path, encoding='utf-8').read()
        except (UnicodeDecodeError, OSError):
            continue
        if '_legacy/' in text:
            problems.append('%s: 运行时引用了 _legacy/（不进仓库，会 404）' % name)


def data_keys_in_docs():
    """从 AGENTS.md「数据键」小节抽出已登记的键（归一化 <charId> 这类占位）。"""
    text = read('AGENTS.md')
    start = text.find('## 数据键')
    if start < 0:
        problems.append('AGENTS.md: 找不到「数据键」小节')
        return set()
    end = text.find('\n## ', start + 1)
    section = text[start:end if end > 0 else len(text)]
    keys = set()
    for token in re.findall(r'yanio\.[A-Za-z0-9_.<>-]+', section):
        token = re.sub(r'<[^>]*>', '', token).rstrip('.-')
        if token:
            keys.add(token)
    return keys


def check_data_keys():
    documented = data_keys_in_docs()
    used = {}
    for path in project_files(('.js',)):
        try:
            text = open(path, encoding='utf-8').read()
        except (UnicodeDecodeError, OSError):
            continue
        for token in re.findall(r'yanio\.[A-Za-z0-9_.-]+', text):
            token = token.rstrip('.-')
            if token and not documented_match(token, documented):
                used.setdefault(token, rel(path))
    for token, where in sorted(used.items()):
        problems.append('%s: 存储键 %s 没在 AGENTS.md「数据键」表登记' % (where, token))


def documented_match(token, documented):
    """token 与登记的键相等，或互为前缀（`yanio.status` 是前缀检测，`.name` 是字段）。"""
    for key in documented:
        if token == key or token.startswith(key + '.') or key.startswith(token + '.'):
            return True
    return False


def main():
    check_refs()
    check_manifest()
    check_js_syntax()
    check_legacy()
    check_data_keys()

    if problems:
        print('检查失败：%d 个问题' % len(problems))
        for p in problems:
            print('  [x] %s' % p)
        return 1

    print('检查通过：入口引用、路径、JSON、JS 语法、_legacy 隔离、存储键全部正常')
    return 0


if __name__ == '__main__':
    sys.exit(main())
