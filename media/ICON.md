# Code Framed icon

The mark is a **bracket camera**: square brackets `[ ]` form the camera body, the top bar carries the viewfinder bump, and a round lens sits inside. Code + capture in one shape. Same rules as SFXCraft's icon (sibling project), so the two read as one family.

`media/icon.svg` is the source of truth. Every other icon file is derived from the same path.

## Geometry

Units are a 32 × 32 viewBox.

| Property | Value |
| --- | --- |
| Tile | `rect` 32 × 32, corner radius 8 |
| Body | `[ ]` brackets, x 6.5 to 25.5, y 10 to 25, bottom tails 2.5 long |
| Bump | 1.5 wide slope up to y 7.5, flat from x 12.5 to 19.5 |
| Lens | circle at (16, 17.5), r 4 |
| Stroke | 1.9, round caps and joins |

```
M9 25H6.5V10H11L12.5 7.5H19.5L21 10H25.5V25H23M12 17.5A4 4 0 1 0 20 17.5A4 4 0 1 0 12 17.5Z
```

## Colours

| Variant | Tile | Mark | Use |
| --- | --- | --- | --- |
| Coral (default) | `#ff7e5f` | `#101113` | Extension icon, Rider plugin icon, README |
| Dark | `#101113` | `#ff7e5f` | Same path, colours swapped |
| Glyph | none | `currentColor` / `#6C707E` | VS Code activity bar (`activity.svg`), Rider action (`rider/.../icons/codeframed.svg`); viewBox `4 4.5 24 24` crops the tile |

## Files

| File | From |
| --- | --- |
| `media/icon.png` (128) | `resvg -w 128 -h 128 media/icon.svg media/icon.png` |
| `media/activity.svg` | path only, stroke 1.6 |
| `rider/src/main/resources/icons/codeframed.svg` | path only, 13 × 13 |
| `rider/src/main/resources/META-INF/pluginIcon.svg` | copy of `icon.svg` at 40 × 40 |


