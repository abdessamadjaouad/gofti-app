# Local fonts

Both faces are self-hosted subsets of the variable fonts that were previously
shipped here. Their copyright and OFL license files (`OFL-Inter.txt`,
`OFL-Noto-Sans-Arabic.txt`) are unchanged. Neither license declares a Reserved
Font Name, so the existing family names stay valid for the modified subsets.

| File | Before | After | Coverage |
| --- | ---: | ---: | --- |
| `inter-latin.woff2` | 48,256 B | 35,056 B | 229 code points (was 230; all real characters kept, only U+0000 dropped) |
| `noto-sans-arabic.woff2` | 87,268 B | 29,664 B | 96 code points (was 402) |

The two files together shrank from 135,524 B to 64,720 B.

## Axes and fallback

The `wght` axis in both files is clamped to 400–750, matching the
`font-weight: 400 750` declarations in `frontend/src/theme.css`. Inter keeps its
entire Latin-1, French and UI punctuation coverage. Noto Sans Arabic keeps the
standard Arabic alphabet (0621–063A), harakat (064B–0652), Arabic punctuation,
both Arabic-Indic and Extended Arabic-Indic digits, ZWJ/ZWNJ/LRM, the common
Persian/Urdu letters and Moroccan ݣ (0763). The `unicode-range` on its
`@font-face` rule lists exactly these code points, so characters outside the
subset (for example Quranic marks in 0600–06FF or Arabic Extended-A) use the
device's fallback fonts.

All OpenType layout features and default metrics are retained, so Arabic
joining, lam-alef, mark positioning, kerning and mixed-digit runs shape as
before.

## Rebuilding

Built with fontTools 4.69.1 and Brotli 1.2.1 in an ephemeral `uv` environment.
There is no runtime dependency. The source files were the vendored Inter 4.001
latin subset (`inter-latin.woff2`, SHA-256
`3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62`) and the
vendored Noto Sans Arabic 2.012 Arabic subset (`noto-sans-arabic.woff2`,
SHA-256 `b92f5da2f2c63a04e4b676402ff5f6cc0ef1e11cc789b5c600242b6f096150b7`),
from repository revision `95f9ec164e1ad75f5e20a5f546e03a497c744c83`.

```sh
uv run --with fonttools==4.69.1 --with brotli==1.2.1 \
  python frontend/scripts/build-fonts.py \
  --inter /path/to/original/inter-latin.woff2 \
  --noto /path/to/original/noto-sans-arabic.woff2
```

The build is deterministic (it preserves the source `head.modified`); the
outputs above hash to
`7c86a59c8ee8e4a6a8abe7d50e3e8067eb22b9d65f1c8c7760e96e4ffe3b4509` and
`63b258a080196a16e64f234a60e7cb07a41ae64a0b747d6d71fb920ee117fda1`.
