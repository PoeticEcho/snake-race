#!/usr/bin/env python3
"""Build the single-file index.html from the dev/ parts.

Usage:
    python3 dev/build.py
    python3 dev/build.py --font /path/to/Jua-Regular.ttf   # re-subset the embedded font

The page embeds a small subset of the Jua font (배달의민족 주아체, SIL OFL 1.1) as base64 so
that the single index.html also works offline. The current subset lives in
dev/Jua-subset.b64 (+ dev/chars.built.txt). It is only rebuilt when the glyph set actually
changed, and then a full Jua-Regular.ttf is needed either via --font or at
dev/Jua-Regular.ttf (fonts.google.com/specimen/Jua, or `pip install fonttools` for pyftsubset).
"""
import argparse
import base64
import glob
import os
import subprocess
import sys

DEV = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(DEV)
OUT = os.path.join(ROOT, 'index.html')
B64_TMP = os.path.join(DEV, 'Jua-subset.ttf')
B64_FILE = os.path.join(DEV, 'Jua-subset.b64')
CHARS_FILE = os.path.join(DEV, 'chars.txt')
CHARS_BUILT = os.path.join(DEV, 'chars.built.txt')
DEFAULT_FONT = os.path.join(DEV, 'Jua-Regular.ttf')
ASCII = (' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
         '.,:;!?+-*/()[]{}<>=%#@&~^*_|\\\'"`$')


def read(p):
    with open(p, 'r', encoding='utf-8') as f:
        return f.read()


def main():
    ap = argparse.ArgumentParser(description='Build index.html from dev/ sources.')
    ap.add_argument('--font', help='full Jua-Regular.ttf, used only if the glyph subset must be rebuilt')
    args = ap.parse_args()
    font_src = args.font or (DEFAULT_FONT if os.path.exists(DEFAULT_FONT) else None)

    template = read(os.path.join(DEV, 'template.html'))
    css = read(os.path.join(DEV, 'style.css'))
    js_parts = sorted(glob.glob(os.path.join(DEV, 'js', '*.js')))
    js = '\n'.join(read(p) for p in js_parts)

    # Keep the font subset in sync with every glyph the page can show.
    text = template + css + js
    chars = set(text) | set(ASCII)
    chars = {c for c in chars if c >= ' ' and c != '\ufeff'}
    chars_sorted = ''.join(sorted(chars))
    with open(CHARS_FILE, 'w', encoding='utf-8') as f:
        f.write(chars_sorted)

    built = read(CHARS_BUILT) if os.path.exists(CHARS_BUILT) else ''
    need = (not os.path.exists(B64_FILE)) or (chars_sorted != built)
    if need:
        if not font_src or not os.path.exists(font_src):
            sys.exit('The glyph set changed but no full Jua-Regular.ttf was found.\n'
                     'Run again with --font path/to/Jua-Regular.ttf (Jua font: '
                     'https://fonts.google.com/specimen/Jua).')
        subprocess.check_call([
            'pyftsubset', font_src,
            '--text-file=' + CHARS_FILE,
            '--output-file=' + B64_TMP,
            '--layout-features=*',
            '--notdef-outline',
        ])
        with open(B64_TMP, 'rb') as f:
            b64 = base64.b64encode(f.read()).decode('ascii')
        with open(B64_FILE, 'w', encoding='ascii') as f:
            f.write(b64)
        with open(CHARS_BUILT, 'w', encoding='utf-8') as f:
            f.write(chars_sorted)
        print('font subset rebuilt: %d glyphs, %d b64 bytes' % (len(chars), len(b64)))

    b64 = read(B64_FILE).strip()
    css_out = css.replace('__FONT_JUA__', b64)
    html = template.replace('__STYLE__', css_out).replace('__SCRIPT__', js)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)
    print('wrote %s (%d bytes, %d lines)' % (OUT, os.path.getsize(OUT), html.count('\n') + 1))


if __name__ == '__main__':
    main()
