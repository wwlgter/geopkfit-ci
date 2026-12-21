"""
最终验证：检查工程内所有资源引用是否都能解析到实际文件，
并检查题库分片（按 zk / gk 两套 manifest）的题数、结构、编码与版本号。

适配 v1.3.x 单 Module 单包目录结构：
  - 源码在 entry/src/main/js/MainAbility（不是旧版 js/default）
  - 分片在 rawfile/shards/zk|gk/，manifest.json 各自一份
  - 单包同时适配圆屏/方屏，designWidth 基准 454（写在 module.js[0].window）
"""
import json
import os
import re
import sys

PROJ = sys.argv[1] if len(sys.argv) > 1 else '/workspace/GeoPKFit'
errors = []
warnings = []
info = []

# 每套题库期望的题数
MODES = (('zk', 1500), ('gk', 2000))

for mod in ('entry',):
    base = f'{PROJ}/{mod}/src/main'
    jsroot = f'{base}/js/MainAbility'
    media = f'{base}/resources/base/media'
    rawfile = f'{base}/resources/rawfile'

    # 0. config.json 与页面路由
    cfg_path = f'{base}/config.json'
    if not os.path.exists(cfg_path):
        errors.append(f'[{mod}] 缺少 config.json')
        continue
    cfg = json.load(open(cfg_path, encoding='utf-8'))
    pages = []
    for js in cfg.get('module', {}).get('js', []):
        pages += js.get('pages', [])
    if not pages:
        errors.append(f'[{mod}] config.json 没有声明 pages')
    for p in pages:
        f = f'{jsroot}/{p}.hml'
        if not os.path.exists(f):
            errors.append(f'[{mod}] 路由 {p} 无对应 .hml 文件: {f}')
    info.append(f'[{mod}] 页面路由 {len(pages)} 个，.hml 文件齐全')

    # 1. media 资源名集合
    if not os.path.isdir(media):
        errors.append(f'[{mod}] 缺少 media 目录')
        continue
    media_names = {os.path.splitext(f)[0] for f in os.listdir(media)
                   if f.lower().endswith('.png')}

    # 2. 扫描源码/配置里的 $media: 与 $string: 引用（跳过 rawfile 题库正文）
    ref_media = set()
    ref_string = set()
    dynamic_prefixes = set()
    raw_prefix = os.path.abspath(rawfile) + os.sep
    for root, _d, files in os.walk(base):
        if (os.path.abspath(root) + os.sep).startswith(raw_prefix):
            continue
        for fn in files:
            if not fn.endswith(('.hml', '.js', '.json')):
                continue
            txt = open(os.path.join(root, fn), encoding='utf-8', errors='ignore').read()
            txt = re.sub(r'/\*.*?\*/', '', txt, flags=re.S)
            txt = re.sub(r'//[^\n]*', '', txt)
            txt = re.sub(r'<!--.*?-->', '', txt, flags=re.S)
            ref_media |= set(re.findall(r'\$media:([A-Za-z0-9_]+)', txt))
            ref_string |= set(re.findall(r'\$string:([A-Za-z0-9_]+)', txt))
            for pre in re.findall(r"'\$media:([A-Za-z0-9_]*)'\s*\+", txt):
                dynamic_prefixes.add(pre)

    # 3. string.json 中定义的名字
    defined = set()
    for sp in (f'{base}/resources/base/element/string.json',
               f'{PROJ}/AppScope/resources/base/element/string.json'):
        if os.path.exists(sp):
            d = json.load(open(sp, encoding='utf-8'))
            for s in d.get('string', []):
                defined.add(s['name'])

    for pre in dynamic_prefixes:
        matched = {n for n in media_names if n.startswith(pre)}
        if not matched:
            errors.append(f'[{mod}] 动态引用前缀 {pre} 匹配不到任何图片资源')
        else:
            info.append(f'[{mod}] 动态引用前缀 {pre}* 匹配到 {len(matched)} 个图片资源')
        ref_media -= {pre}

    missing_media = ref_media - media_names
    missing_string = ref_string - defined
    if missing_media:
        errors.append(f'[{mod}] 引用了不存在的图片: {sorted(missing_media)[:5]}')
    if missing_string:
        errors.append(f'[{mod}] 引用了不存在的字符串: {sorted(missing_string)[:5]}')
    if not missing_media and not missing_string:
        info.append(f'[{mod}] 资源引用全部可解析 (media {len(ref_media)} 项 / string {len(ref_string)} 项)')

    # 4. 分片清单 vs 实际文件（zk / gk 各自 manifest）
    all_stems = []
    for mode, expect in MODES:
        mpath = f'{rawfile}/shards/{mode}/manifest.json'
        if not os.path.exists(mpath):
            errors.append(f'[{mod}] 缺少 {mode} 的 manifest: {mpath}')
            continue
        mraw = open(mpath, 'rb').read()
        if any(b > 127 for b in mraw):
            errors.append(f'[{mod}] {mode}/manifest.json 不是纯 ASCII')
        try:
            manifest = json.loads(mraw.decode('utf-8'))
        except Exception as e:
            errors.append(f'[{mod}] {mode}/manifest.json 解析失败: {e}')
            continue

        files = manifest.get('files')
        if not isinstance(files, list) or not files:
            errors.append(f'[{mod}] {mode}/manifest.json 缺少 files')
            continue

        total_q = 0
        nat = 0
        hum = 0
        bad_q = 0
        for s in files:
            if not isinstance(s, dict) or 'f' not in s or 'n' not in s:
                errors.append(f'[{mod}] {mode}/manifest.json 条目格式错误: {s}')
                continue
            p = f'{rawfile}/shards/{mode}/{s["f"]}'
            if not os.path.exists(p):
                errors.append(f'[{mod}] 缺少分片文件 {mode}/{s["f"]}')
                continue
            raw = open(p, 'rb').read()
            if any(b > 127 for b in raw):
                errors.append(f'[{mod}] 分片 {mode}/{s["f"]} 不是纯 ASCII（应为 JSON 转义）')
            try:
                items = json.loads(raw.decode('utf-8'))
            except Exception as e:
                errors.append(f'[{mod}] 分片 {mode}/{s["f"]} 解析失败: {e}')
                continue
            if len(items) != s['n']:
                errors.append(f'[{mod}] 分片 {mode}/{s["f"]} 题数不符: 期望 {s["n"]} 实际 {len(items)}')
            for it in items:
                if (not it.get('s') or len(it.get('o', [])) != 4
                        or not isinstance(it.get('a'), int)
                        or it['a'] < 0 or it['a'] > 3
                        or not it.get('k') or not it.get('e')):
                    bad_q += 1
                if it.get('g') == '人文':
                    hum += 1
                else:
                    nat += 1
                all_stems.append(it.get('s', ''))
            total_q += len(items)

        if total_q != expect:
            errors.append(f'[{mod}] {mode} 题数为 {total_q}，期望 {expect}')
        if bad_q:
            errors.append(f'[{mod}] {mode} 有 {bad_q} 道题结构不合法（4 选项 / 答案 0-3 / 题干 / 知识点 / 解析非空）')
        if manifest.get('n') != total_q:
            errors.append(f'[{mod}] {mode} manifest.n={manifest.get("n")} 与实际 {total_q} 不符')
        if manifest.get('nat') != nat or manifest.get('hum') != hum:
            errors.append(f'[{mod}] {mode} manifest 自然/人文计数不符: '
                          f'manifest={manifest.get("nat")}/{manifest.get("hum")} 实际={nat}/{hum}')
        info.append(f'[{mod}] {mode}: {total_q} 题 / {len(files)} 片，'
                    f'自然 {nat} / 人文 {hum}，分片纯 ASCII')

    if len(all_stems) != len(set(all_stems)):
        dup = len(all_stems) - len(set(all_stems))
        errors.append(f'[{mod}] 题干重复 {dup} 条')
    else:
        info.append(f'[{mod}] 共 {len(all_stems)} 题，题干无重复')

    # 5. distroFilter 分辨率写法
    df = cfg.get('module', {}).get('distroFilter', {})
    for win in df.get('screenWindow', {}).get('value', []):
        if ' ' in win:
            errors.append(f'[{mod}] screenWindow "{win}" 含空格，应为无空格写法')
    info.append(f'[{mod}] distroFilter: shape={df.get("screenShape", {}).get("value")} '
                f'window={df.get("screenWindow", {}).get("value")}')

    # 6. designWidth：本工程 deviceConfig 为空，不设置 designWidth 也合法；
    #    若以后设置，则必须与形状匹配。
    dw = None
    for js in cfg.get('module', {}).get('js', []):
        w = (js.get('window') or {}).get('designWidth')
        if w is not None:
            dw = w
            break
    if dw is None:
        try:
            dw = cfg.get('deviceConfig', {})['default']['window']['designWidth']
        except (KeyError, TypeError):
            pass
    expect_dw = 454
    if dw is not None and dw != expect_dw:
        errors.append(f'[{mod}] designWidth {dw} 与单包基准不匹配（应为 {expect_dw}）')
    elif dw is None:
        info.append(f'[{mod}] 未设置 designWidth（Lite 形态，沿用默认 px）')
    else:
        info.append(f'[{mod}] designWidth={dw}（单包圆方共用基准）')

    # 7. 版本号字段完整性
    ver = cfg.get('app', {}).get('version')
    if not isinstance(ver, dict) or not ver.get('name') or not isinstance(ver.get('code'), int):
        errors.append(f'[{mod}] config.json 的 app.version 不合法')

# 8. 两 Module bundleName / 版本一致
bns = set()
vers = set()
for mod in ('entry',):
    cfg = json.load(open(f'{PROJ}/{mod}/src/main/config.json', encoding='utf-8'))
    bns.add(cfg.get('app', {}).get('bundleName'))
    v = cfg.get('app', {}).get('version') or {}
    vers.add((v.get('name'), v.get('code')))
if len(bns) > 1:
    errors.append(f'bundleName 不一致: {bns}')
else:
    info.append(f'bundleName: {bns.pop()}')
mod_ver = None
if len(vers) > 1:
    errors.append(f'版本不一致: {vers}')
else:
    mod_ver = next(iter(vers))
    info.append(f'entry Module 版本: {mod_ver}')

appscope_path = f'{PROJ}/AppScope/app.json5'
if os.path.exists(appscope_path):
    try:
        app = json.load(open(appscope_path, encoding='utf-8')).get('app', {})
        if mod_ver is None:
            warnings.append('未能汇总 Module 版本，跳过 AppScope 版本比对')
        elif (app.get('versionName'), app.get('versionCode')) != mod_ver:
            errors.append(f'AppScope 版本 {app.get("versionName")}/{app.get("versionCode")} '
                          f'与 Module 版本 {mod_ver} 不一致')
        else:
            info.append(f'AppScope 与 Module 版本一致: {app.get("versionName")}/{app.get("versionCode")}')
    except Exception as e:
        warnings.append(f'AppScope/app.json5 未能解析: {e}')

# 9. 体积
for mod in ('entry',):
    mp = f'{PROJ}/{mod}/src/main/resources/base/media'
    rp = f'{PROJ}/{mod}/src/main/resources/rawfile'
    if not os.path.isdir(mp) or not os.path.isdir(rp):
        continue
    m = sum(os.path.getsize(mp + '/' + f) for f in os.listdir(mp))
    r = sum(os.path.getsize(os.path.join(dp, f))
            for dp, _dn, fs in os.walk(rp) for f in fs)
    info.append(f'[{mod}] 资源体积: media {m//1024}KB + rawfile {r//1024}KB = {(m+r)//1024}KB')

print('=' * 60)
print('最终验证报告')
print('=' * 60)
for i in info:
    print('  [info]', i)
for w in warnings:
    print('  [warn]', w)
for e in errors:
    print('  [ERROR]', e)
print('=' * 60)
print(f'错误 {len(errors)} 项' + (f'，警告 {len(warnings)} 项' if warnings else ''))
sys.exit(1 if errors else 0)
