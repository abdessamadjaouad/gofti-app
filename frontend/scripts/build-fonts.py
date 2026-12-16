"""Rebuild the two local WOFF2 fonts served by Gofti.

The inputs are the upstream variable fonts that were vendored before this
subsetting change: Inter 4.001's latin subset and Noto Sans Arabic 2.012.
The script trims each font to the code points Gofti's French and Arabic UI
needs and clamps the wght axis to the 400-750 range declared in theme.css.
Characters outside the subset fall back to the next font in the CSS stack, so
the files stay small without hiding text. Keep this script and theme.css's
unicode-range in sync when the copy or catalog alphabets grow.
"""

import argparse
import pathlib

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer


def codepoints(start, end):
    """Return every code point from start to end, inclusive.

    A tiny helper keeps the coverage lists below readable as ranges instead of
    long, error-prone runs of numbers.
    """
    return set(range(start, end + 1))


# Latin UI copy, French accents, punctuation and symbols. The only original
# Inter entries this drops are U+0000 and glyphs outside the source font.
INTER_UNICODES = (
    codepoints(0x20, 0x7E) | codepoints(0xA0, 0xFF)
    | {0x0131, 0x0152, 0x0153, 0x02BB, 0x02BC, 0x02C6, 0x02DA, 0x02DC}
    | codepoints(0x300, 0x304) | {0x308, 0x309, 0x323}
    | {0x2002, 0x2009, 0x200B, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A,
       0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2032, 0x2033, 0x2039,
       0x203A, 0x2044, 0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0xFEFF}
)

# Arabic letters, harakat, both digit sets, Arabic punctuation, ZWNJ/ZWJ/LRM,
# plus the Persian/Urdu letters and Moroccan ݣ that catalog names may use.
# Other Arabic blocks (Quranic marks, Arabic Extended-A/B) fall back to the
# system font instead of shipping hundreds of rarely used glyphs.
ARABIC_UNICODES = (
    {0x060C, 0x061B, 0x061F}
    | codepoints(0x0621, 0x063A)
    | codepoints(0x0640, 0x0655)
    | codepoints(0x0660, 0x066C)
    | {0x0670, 0x0671}
    | {0x0679, 0x067E, 0x0686, 0x0688, 0x0691, 0x0698}
    | {0x06A4, 0x06A9, 0x06AD, 0x06AF, 0x06BA, 0x06BE, 0x06C1, 0x06CC, 0x06D2, 0x06D4}
    | {0x0763}
    | codepoints(0x06F0, 0x06F9)
    | codepoints(0x200C, 0x200E)
)


def build(src, dst, unicodes, weight_range):
    """Subset one source font and clamp its weight axis into a new WOFF2.

    Keeping all layout features lets HarfBuzz close over the contextual Arabic
    forms and Latin alternates before unused outlines are removed. The axis
    clamp drops variation deltas for weights the CSS never asks for, which is
    where most of the file-size saving comes from.
    """
    # Preserve the source timestamp so repeated builds are byte-for-byte stable.
    font = TTFont(src, recalcTimestamp=False)
    opts = subset.Options()
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.name_legacy = True
    opts.name_languages = ['*']
    opts.notdef_outline = True
    opts.recalc_timestamp = False
    subsetter = subset.Subsetter(options=opts)
    subsetter.populate(unicodes=sorted(unicodes))
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(
        font, {'wght': weight_range}, inplace=True, updateFontNames=False
    )
    font.flavor = 'woff2'
    font.save(dst)
    out = TTFont(dst, recalcTimestamp=False)
    print(
        f'{pathlib.Path(dst).name}: {pathlib.Path(dst).stat().st_size} bytes, '
        f'{out["maxp"].numGlyphs} glyphs, {len(out["cmap"].getBestCmap())} codepoints, '
        f'wght {out["fvar"].axes[0].minValue:g}-{out["fvar"].axes[0].maxValue:g}'
    )


if __name__ == '__main__':
    # Point these arguments at the upstream source fonts, not at the already
    # built files in frontend/public/fonts. The README next to the fonts lists
    # the versions and hashes this subset was originally produced from.
    ap = argparse.ArgumentParser()
    ap.add_argument('--inter', required=True, help='upstream Inter variable latin WOFF2')
    ap.add_argument('--noto', required=True, help='upstream Noto Sans Arabic variable WOFF2')
    ap.add_argument('--out', default='frontend/public/fonts')
    a = ap.parse_args()
    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    build(a.inter, out / 'inter-latin.woff2', INTER_UNICODES, (400, 750))
    build(a.noto, out / 'noto-sans-arabic.woff2', ARABIC_UNICODES, (400, 750))
