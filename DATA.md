# Showcase data contract

The site code (`index.html`, `item.html`, `css/`, `js/`, `fonts/`, `tools/`) is maintained by Hark. The Blender pipeline publishes items by adding data only:

```
data/items.json                    {"updated": "YYYY-MM-DD", "items": ["<id>", ...]}   (display order doesn't matter; the site sorts)
data/items/<id>/item.json          one item (schema below)
data/items/<id>/hero.webp          1200x900, 3/4 front, model filling about 75% of the frame, backdrop rgb(184,190,196)
data/items/<id>/views/00.webp..   8 to 16 stills (12 recommended), 1200x900 WebP q85, same backdrop and lighting (see View set below), same camera distance and backdrop, one full turn, starting at 3/4 front
data/items/<id>/*.webp|png|jpg     gallery images and textures named in item.json
data/items/<id>/lod0.glb           build items only: LOD0 with its real textures (never for paint jobs on There geometry)
```

## item.json
```json
{
  "id": "buggy_aurora_veil",                 // = folder name, [a-z0-9_]
  "title": "Aurora Veil",
  "kind": "paint" | "build",
  "status": "concept" | "detailed" | "validated" | "submitted" | "approved",
  "date": "2026-12-30",
  "group": "buggy2" | "buggy4" | "furniture" | "other",
  "summary": "One or two plain sentences about the design.",
  "kit": {"name": "Vehicle Painter", "zip": "vehicle_painter.zip", "product_type": "buggypaint",
          "product_label": "2-Seater Buggy", "base_model": "m00_buggy2.model"},   // base_model required for paint
  "media": {"hero": "hero.webp",
            "views": [{"src": "views/00.webp", "label": "Front three-quarter"}],   // first view = hero angle
            "glb": "lod0.glb",                                        // build only
            },
  "textures": [{"file": "t00_body.jpg", "w": 512, "h": 512, "format": "JPEG", "role": "Body (t00_body)"}],
  "texture_budget": {"max_count": 3, "max_px": 327680},            // from price.cgi for the product type
  "geometry": {"lods": [{"name": "LOD0", "verts": 168, "verts_budget": 200, "tris": 84, "tris_budget": 100, "distance": 25}],
               "collision": {"polys": 6, "budget": 20}, "model_kb": 4.5, "model_kb_budget": 200},   // build only
  "checks": [{"name": "seam_continuity", "result": "pass" | "fail" | "not_run", "detail": "0 of 14 seams over ΔE 25"}],
  "assets": [{"file": "oak_veneer_01", "source": "Poly Haven", "licence": "CC0", "url": "https://polyhaven.com/a/oak_veneer_01", "use": "tabletop bake"}],
  "palette": ["#28282b"],
  "pricing": {"currency": "T$", "usd_rate": 1800, "submission_fee": 9850, "wholesale": 8850, "suggested_price": 14850,
              "profit_per_sale": 6000, "breakeven_sales": 2, "basis": "why this price", "for_sale": false},
  "listing": {"title": "Aurora Veil Buggy", "description": "What There buyers read. Credit every third-party asset here. No URLs or ads."},
  "rules": [{"rule": "Original artwork, no brand names or logos", "ok": true}],   // ok: true | false | null (not checked yet)
  "paint_method": "bake_v1",   // paint items: required past concept; set only by the seam-safe bake pipeline
  "notes": "Optional designer notes.",
  "commit": "6136d1c",
  "downloads": [{"label": "Textures (zip)", "file": "textures.zip"}]   // optional, our own files only
}
```

Paint jobs can't leave concept unless they were produced by the bake pipeline (`paint_method: "bake_v1"`) and both `stock_residue` and `seam_continuity` pass. CI enforces this on every push.

Status rules: `validated`, `submitted` and `approved` need every check to pass. Concepts show why they're concepts. `pricing.for_sale` is true only from `validated` onwards.

## Publishing
1. Write the item folder and add the id to `data/items.json`.
2. `python3 tools/validate_data.py` must exit 0.
3. `python3 tools/test_site.py --shots /tmp/shots` must exit 0 (Playwright + Chromium). Look at the screenshots.
4. Commit only `data/` and push. Don't edit the site code; ask Hark for changes.

## View set (12 stills, rendered with EEVEE in one script call)
Orbit at 3/4 height, camera fitted to the model's bounding box, the same distance for all:
1 Front three-quarter (right), 2 Front, 3 Front three-quarter (left), 4 Left side, 5 Rear three-quarter (left), 6 Rear, 7 Rear three-quarter (right), 8 Right side,
then 9 Top down, 10 Low front (hero detail), 11 Close-up of the main graphic, 12 Close-up of the second detail (rear or side).
Label each view in item.json. The site cross-fades between them and auto-advances slowly. Builds also ship lod0.glb for a live 3D view.

## Render quality (enforced by tools/validate_data.py; hard errors once an item is past concept)
- Render at 2400x1800 and downsample to 1200x900 with Lanczos. Never upscale. The detail score must be ≥ 1.2.
- The model fills ≥ 60% of the frame width in orbit views. Fit the camera to the bounding box using a 50–70 mm lens, not a wide angle.
- Lighting: a soft studio HDRI (Poly Haven CC0, logged in ASSETS.csv) plus a key and a rim light. AgX view transform, medium-high contrast, a soft contact shadow on the floor, and a gentle gradient backdrop of rgb(184,190,196).
- Textures: Linear filtering with mipmaps, never Closest. Show the in-world texture size honestly (no AI upscaling of textures). Smooth shading where the stock model is smooth.
- EEVEE Next with 64+ samples, raytracing on, and AO. WebP at q90.
