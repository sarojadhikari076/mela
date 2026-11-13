# Fonts for the share cards

The organiser pages' share cards (`components/marketing/share-card-image.tsx`, decision 587) are
drawn on the server, where `next/font` can't reach, so they read the pages' fonts from here. The
pages themselves still load theirs through `next/font/google` in `[locale]/layout.tsx`.

Each file is Google Fonts' variable font, unmodified, renamed only to drop the axis list from its
name. HarfBuzz sets the axes when it draws, as the page's `font-stretch` and `font-weight` do.

| File                                          | Family                     | Axes                            | From `google/fonts`                                                      | SHA-256            |
| --------------------------------------------- | -------------------------- | ------------------------------- | ------------------------------------------------------------------------ | ------------------ |
| `archivo/Archivo.ttf`                         | Archivo 2.001              | `wght` 100–900, `wdth` 62–125   | `ofl/archivo/Archivo[wdth,wght].ttf` at `95f4904f`                       | `0e094a7d…b05053`  |
| `noto-sans-devanagari/NotoSansDevanagari.ttf` | Noto Sans Devanagari 2.007 | `wght` 100–900, `wdth` 62.5–100 | `ofl/notosansdevanagari/NotoSansDevanagari[wdth,wght].ttf` at `2bc5d431` | `14ec4af4…d29853e` |
| `space-grotesk/SpaceGrotesk.ttf`              | Space Grotesk 2.000        | `wght` 300–700                  | `ofl/spacegrotesk/SpaceGrotesk[wght].ttf` at `00a38a53`                  | `acad6de1…d79f72`  |

All three are under the SIL Open Font License 1.1, with no Reserved Font Name, and each folder
keeps its `OFL.txt`. Replace a file only with a newer one from the same place, and update its row.
