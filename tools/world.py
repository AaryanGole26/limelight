#!/usr/bin/env python3
"""Copies the open fonts for other scripts into assets/fonts and writes ui/shared/world.css.
Usage: python3 tools/world.py <folder with node_modules>   (needs the @fontsource packages named below)"""
import os, sys, shutil
SRC, HERE = os.path.join(sys.argv[1], 'node_modules'), os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, 'assets/fonts')
V, S = '@fontsource-variable/', '@fontsource/'
DEVA = 'U+0900-097F,U+1CD0-1CFF,U+200C-200D,U+20B9,U+25CC,U+A8E0-A8FF'
RANGE = {'devanagari': DEVA, 'bengali': 'U+0951-0952,U+0964-0965,U+0980-09FE,U+200C-200D,U+20B9', 'gurmukhi': 'U+0951-0952,U+0964-0965,U+0A01-0A76,U+200C-200D,U+20B9,U+262C', 'gujarati': 'U+0951-0952,U+0964-0965,U+0A80-0AFF,U+200C-200D,U+20B9,U+A830-A839',
  'oriya': 'U+0951-0952,U+0964-0965,U+0B01-0B77,U+200C-200D,U+20B9', 'tamil': 'U+0964-0965,U+0B82-0BFA,U+200C-200D,U+20B9', 'telugu': 'U+0951-0952,U+0964-0965,U+0C00-0C7F,U+200C-200D,U+20B9', 'kannada': 'U+0951-0952,U+0964-0965,U+0C80-0CF3,U+200C-200D,U+20B9', 'malayalam': 'U+0951-0952,U+0964-0965,U+0D00-0D7F,U+200C-200D,U+20B9',
  'arabic': 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-08FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFC', 'hebrew': 'U+0590-05FF,U+200C-200F,U+20AA,U+FB1D-FB4F', 'thai': 'U+0E01-0E5B,U+200B-200D', 'cyrillic': 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', 'cyrillic-ext': 'U+0460-048F,U+0492-04AF,U+04B2-052F,U+20B4', 'greek': 'U+0370-03FF',
  'latin': 'U+0000-00FF,U+2000-206F,U+20AC,U+2122', 'latin-ext': 'U+0100-02BA,U+1E00-1E9F,U+20A0-20C0', 'vietnamese': 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'}
FACES = [  # family, package, part, weights
  *[('World LL', V + 'anek-' + n, p, '100 800') for n, p in (('devanagari', 'devanagari'), ('bangla', 'bengali'), ('gurmukhi', 'gurmukhi'), ('gujarati', 'gujarati'), ('odia', 'oriya'), ('tamil', 'tamil'), ('telugu', 'telugu'), ('kannada', 'kannada'), ('malayalam', 'malayalam'))],
  ('World LL', V + 'vazirmatn', 'arabic', '100 900'), ('World LL', V + 'heebo', 'hebrew', '100 900'), ('World LL', V + 'noto-sans-thai', 'thai', '100 900'), *[('World LL', V + 'geologica', p, '100 900') for p in ('cyrillic', 'cyrillic-ext', 'greek', 'vietnamese')],
  # Hindi and Marathi get a match for the character of each font.
  ('Rave LL', S + 'rozha-one', 'devanagari', '100 900'), ('Playfair LL', S + 'rozha-one', 'devanagari', '100 900'), ('Film LL', V + 'noto-serif-devanagari', 'devanagari', '100 900'), ('Fraunces LL', V + 'noto-serif-devanagari', 'devanagari', '100 900'),
  ('Marker LL', S + 'kalam', 'devanagari', '100 900'), ('Script LL', S + 'amita', 'devanagari', '100 900'), ('Fredoka LL', V + 'baloo-2', 'devanagari', '400 800'), ('Outfit LL', V + 'baloo-2', 'devanagari', '400 800'), ('Ink LL', V + 'baloo-2', 'devanagari', '400 800'), ('Board LL', S + 'khand', 'devanagari', '100 900'), ('Press LL', S + 'khand', 'devanagari', '100 900'),
  # Marker and Script only have western letters. These take over for a song in Polish, Turkish, Czech and so on.
  *[('Hand LL', S + 'kalam', p, '100 900') for p in ('latin', 'latin-ext')], *[('Brush LL', S + 'amita', p, '100 900') for p in ('latin', 'latin-ext')],
  # The other scripts a font comes with itself.
  ('Bricolage', V + 'bricolage-grotesque', 'vietnamese', '200 800'), *[('Unbounded LL', V + 'unbounded', p, '200 900') for p in ('cyrillic', 'cyrillic-ext', 'vietnamese')], *[('Playfair LL', V + 'playfair-display', p, '400 900') for p in ('cyrillic', 'vietnamese')],
  *[('JetBrains LL', V + 'jetbrains-mono', p, '100 800') for p in ('cyrillic', 'cyrillic-ext', 'greek', 'vietnamese')], ('Fraunces LL', V + 'fraunces', 'vietnamese', '100 900'), ('Fredoka LL', V + 'fredoka', 'hebrew', '300 700'), ('Fredoka LL', V + 'baloo-2', 'vietnamese', '400 800'), ('Press LL', V + 'archivo', 'vietnamese', '100 900')]
css = ['/* Made by tools/world.py: letters beyond English and western Europe. Each file is only read when a song needs it. */']
# Chromium only joins files into one font if they state the same weights.
WEIGHTS = {'Bricolage': '200 800', 'Unbounded LL': '200 900', 'Playfair LL': '400 900', 'JetBrains LL': '100 800', 'Fredoka LL': '300 700'}
for family, pack, part, _ in FACES:
    w = WEIGHTS.get(family, '100 900')
    base = pack.split('/')[1]; name = f'{base}-{part}.woff2'; tail = 'wght' if pack.startswith(V) else '700' if base in ('kalam', 'amita', 'khand') else '400'
    shutil.copyfile(f'{SRC}/{pack}/files/{base}-{part}-{tail}-normal.woff2', f'{OUT}/{name}'); shutil.copyfile(f'{SRC}/{pack}/LICENSE', f'{OUT}/{base}-LICENSE.txt')
    css.append(f"@font-face{{font-family:'{family}';src:url('../../assets/fonts/{name}') format('woff2');font-weight:{w};unicode-range:{RANGE[part]};font-display:block}}")
open(os.path.join(HERE, 'ui/shared/world.css'), 'w').write('\n'.join(css) + '\n')
