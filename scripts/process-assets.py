#!/usr/bin/env python3
"""
islandX Zero-CORS Asset Pipeline
- Splits assets/spritesheet_raw.png into a 4x4 grid
- Applies border-seeded BFS Flood-Fill alpha transparency (preserves internal whites!)
- Removes tiny caption/noise islands via 2D Connected-Component filtering
- Centers each sprite into a crisp 96x96 RGBA frame -> assets/spritesheet_clean.png (384x384)
- Validates PNG magic header (89 50 4E 47) & IHDR dimensions
- Bundles assets/island_map_bg.png + assets/spritesheet_clean.png into src/assets-bundle.js
"""
import base64
import collections
import json
import os
import struct
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG_PATH = os.path.join(ROOT, "assets", "island_map_bg.png")
RAW_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_raw.png")
CLEAN_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_clean.png")
RAW_FEMALE_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_female_raw.png")
CLEAN_FEMALE_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_female_clean.png")
RAW_PROPS_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_props_raw.png")
CLEAN_PROPS_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_props_clean.png")
RAW_REBEL_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_rebel_raw.png")
CLEAN_REBEL_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_rebel_clean.png")
RAW_TYPHOON_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_typhoon_raw.png")
CLEAN_TYPHOON_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_typhoon_clean.png")
RAW_FARM_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_farm_raw.png")
CLEAN_FARM_SHEET_PATH = os.path.join(ROOT, "assets", "spritesheet_farm_clean.png")
ENDING_PALACE_PATH = os.path.join(ROOT, "assets", "ending_palace_art.png")
ENDING_RAFT_PATH = os.path.join(ROOT, "assets", "ending_raft_art.png")
TIGER_SOURCE_PATH = os.path.join(ROOT, "assets", "cutscene_tiger_hunt.png")
TIGER_MAP_PATH = os.path.join(ROOT, "assets", "tiger_map.png")
CUTSCENE_ASSETS = [
    ("cutscene_disease_eradication", "cutscene_disease_eradication.png"),
    ("ending_collapse_art", "ending_collapse_art.png"),
    ("ending_legend_art", "ending_legend_art.png"),
    ("cutscene_rebel_secession", "cutscene_rebel_secession.png"),
    ("cutscene_tiger_hunt", "cutscene_tiger_hunt.png"),
    ("cutscene_typhoon", "cutscene_typhoon.png"),
    ("cutscene_first_fire", "cutscene_first_fire.png"),
    ("cutscene_first_shelter", "cutscene_first_shelter.png"),
]
BUNDLE_PATH = os.path.join(ROOT, "src", "assets-bundle.js")

REBEL_FRAME_MAP = {
    "rebel_warrior": 0,
    "rebel_chief": 1,
    "rebel_scout": 2,
    "rebel_totem": 3,
}

PROPS_FRAME_MAP = {
    "lean_to_tent": 0,
    "hide_tent": 1,
    "wooden_hut": 2,
    "stockpile_crates": 3,
    "water_well": 4,
    "palisade_gate": 5,
    "totem_shrine": 6,
    "drying_rack": 7,
}

FRAME_SIZE = 96
GRID_COLS = 4
GRID_ROWS = 4

FRAME_MAP = {
    "loyalist": 0,
    "neutral": 1,
    "escapist": 2,
    "settler": 3,
    "rebel": 4,
    "feral": 5,
    "child": 6,
    "elder": 7,
    "campfire": 8,
    "shipwreck": 9,
    "raft": 10,
    "palace": 11,
    "boar": 12,
    "workshop": 13,
    "grave": 14,
    "omen": 15,
}


def is_bg_white(r, g, b, threshold=232, spread=28):
    return r >= threshold and g >= threshold and b >= threshold and (max(r, g, b) - min(r, g, b)) <= spread


def flood_fill_transparent(cell_img):
    """Border-seeded BFS Flood-Fill so internal white pixels (eyes, shirts, sails) stay opaque."""
    img = cell_img.convert("RGBA")
    w, h = img.size
    px = img.load()
    visited = [[False] * w for _ in range(h)]
    q = collections.deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_bg_white(r, g, b):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if is_bg_white(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if is_bg_white(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))
    return img


def remove_small_components(img, min_pixels=120, keep_largest_ratio=0.06):
    """2D Connected-Component filter removing captions / stray pixel dust."""
    w, h = img.size
    px = img.load()
    comp_id = [[-1] * w for _ in range(h)]
    sizes = []

    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0 or comp_id[y][x] != -1:
                continue
            cid = len(sizes)
            q = collections.deque([(x, y)])
            comp_id[y][x] = cid
            count = 0
            while q:
                cx, cy = q.popleft()
                count += 1
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and comp_id[ny][nx] == -1 and px[nx, ny][3] > 0:
                        comp_id[ny][nx] = cid
                        q.append((nx, ny))
            sizes.append(count)

    if not sizes:
        return img

    largest = max(sizes)
    cutoff = max(min_pixels, int(largest * keep_largest_ratio))
    for y in range(h):
        for x in range(w):
            cid = comp_id[y][x]
            if cid != -1 and sizes[cid] < cutoff:
                px[x, y] = (0, 0, 0, 0)
    return img


def fit_and_center(img, size=FRAME_SIZE, pad=6):
    bbox = img.getbbox()
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if not bbox:
        return out
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    max_dim = size - pad * 2
    scale = min(max_dim / cw, max_dim / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.NEAREST)
    ox = (size - nw) // 2
    oy = (size - nh) // 2
    out.paste(resized, (ox, oy), resized)
    return out


def verify_png(path):
    with open(path, "rb") as f:
        data = f.read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", f"Invalid PNG header: {path}"
    w, h = struct.unpack(">II", data[16:24])
    return data, w, h


def extract_tiger_map():
    """Extract the right-facing tiger from its source cutscene using a traced matte."""
    source = Image.open(TIGER_SOURCE_PATH).convert("RGBA")
    # Source-space silhouette trace around the tiger. Supersampling keeps the
    # outline soft while retaining the original painted pixels and details.
    outline = [
        (60,186),(64,185),(69,186),(74,190),(81,193),(88,195),(93,194),(97,189),
        (102,179),(109,169),(117,160),(128,154),(141,149),(156,145),(172,140),
        (191,138),(210,140),(225,145),(238,151),(250,151),(259,146),(269,142),
        (276,137),(281,136),(287,140),(292,146),(298,144),(304,138),(310,140),
        (316,144),(320,150),(322,158),(329,164),(337,169),(344,176),(348,183),
        (348,190),(344,198),(338,203),(329,205),(322,206),(318,211),(320,218),
        (328,224),(339,231),(350,238),(360,243),(366,247),(369,252),(368,257),
        (364,261),(359,264),(354,263),(348,260),(342,257),(337,256),(333,259),
        (331,264),(327,269),(322,273),(317,275),(313,273),(308,269),(303,263),
        (298,258),(292,254),(286,251),(280,248),(274,245),(267,241),(260,237),
        (252,233),(244,228),(236,224),(228,222),(220,222),(213,225),(205,231),
        (198,238),(191,247),(184,256),(177,265),(169,273),(161,282),(153,290),
        (145,296),(138,299),(132,296),(127,292),(123,287),(119,285),(114,287),
        (109,292),(105,295),(101,294),(96,291),(93,287),(93,282),(96,276),(100,269),(104,261),(108,252),
        (111,243),(113,234),(112,230),(107,224),(99,218),(96,214),(91,212),
        (83,209),(74,205),(66,201),(60,197),(57,193),(57,190),(58,188)
    ]
    scale = 4
    matte = Image.new("L", (source.width * scale, source.height * scale), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(matte).polygon([(x * scale, y * scale) for x, y in outline], fill=255)
    matte = matte.resize(source.size, Image.Resampling.LANCZOS)
    source.putalpha(matte)

    # Remove strongly cyan/green jungle pixels that fall inside concave gaps in
    # the trace; neutral whites, greys and black stripes on the tiger remain.
    px = source.load()
    for y in range(source.height):
        for x in range(source.width):
            r, g, b, a = px[x, y]
            if a and ((g - r > 8 and g > b - 5) or (b - r > 12 and b > g + 4)):
                px[x, y] = (0, 0, 0, 0)
            elif a == 0:
                px[x, y] = (0, 0, 0, 0)
    tiger = source.crop((48, 132, 374, 306))
    # Drop tiny isolated alpha fragments left by the source illustration.
    alpha = tiger.load()
    seen = set()
    for sy in range(tiger.height):
        for sx in range(tiger.width):
            seed = sy * tiger.width + sx
            if seed in seen or alpha[sx, sy][3] == 0:
                continue
            queue = collections.deque([(sx, sy)])
            seen.add(seed)
            component = []
            while queue:
                x, y = queue.popleft()
                component.append((x, y))
                for ny in range(max(0, y - 1), min(tiger.height, y + 2)):
                    for nx in range(max(0, x - 1), min(tiger.width, x + 2)):
                        idx = ny * tiger.width + nx
                        if idx not in seen and alpha[nx, ny][3] > 0:
                            seen.add(idx)
                            queue.append((nx, ny))
            if len(component) < 4:
                for x, y in component:
                    alpha[x, y] = (0, 0, 0, 0)
    for y in range(tiger.height):
        for x in range(tiger.width):
            r, g, b, a = alpha[x, y]
            if a == 0:
                alpha[x, y] = (0, 0, 0, 0)
    tiger.save(TIGER_MAP_PATH, "PNG")
    return verify_png(TIGER_MAP_PATH)


def process_sheet(raw_path, clean_path, cols, rows):
    raw = Image.open(raw_path).convert("RGBA")
    rw, rh = raw.size
    cell_w = rw / cols
    cell_h = rh / rows
    clean_sheet = Image.new("RGBA", (FRAME_SIZE * cols, FRAME_SIZE * rows), (0, 0, 0, 0))
    min_px = max(80, int((cell_w * cell_h) * 0.004))

    for row in range(rows):
        for col in range(cols):
            left = int(round(col * cell_w))
            top = int(round(row * cell_h))
            right = int(round((col + 1) * cell_w))
            bottom = int(round((row + 1) * cell_h))
            cell = raw.crop((left, top, right, bottom))
            cell = flood_fill_transparent(cell)
            cell = remove_small_components(cell, min_pixels=min_px)
            frame = fit_and_center(cell, FRAME_SIZE, pad=6)
            clean_sheet.paste(frame, (col * FRAME_SIZE, row * FRAME_SIZE))

    clean_sheet.save(clean_path, "PNG")
    sh_bytes, sh_w, sh_h = verify_png(clean_path)
    alpha_vals = list(clean_sheet.getdata(3))
    transparent_ratio = sum(1 for a in alpha_vals if a == 0) / len(alpha_vals)
    assert transparent_ratio > 0.25, f"Expected transparent sheet background, got {transparent_ratio:.2%}"
    return sh_bytes, sh_w, sh_h, transparent_ratio


def main():
    assert os.path.exists(BG_PATH), f"Missing background image: {BG_PATH}"
    assert os.path.exists(RAW_SHEET_PATH), f"Missing raw spritesheet: {RAW_SHEET_PATH}"

    bg_bytes, bg_w, bg_h = verify_png(BG_PATH)
    tiger_bytes, tiger_w, tiger_h = extract_tiger_map()
    sh_bytes, sh_w, sh_h, transparent_ratio = process_sheet(RAW_SHEET_PATH, CLEAN_SHEET_PATH, GRID_COLS, GRID_ROWS)

    bundle_obj = {
        "island_map_bg": "data:image/png;base64," + base64.b64encode(bg_bytes).decode("ascii"),
        "spritesheet_clean": "data:image/png;base64," + base64.b64encode(sh_bytes).decode("ascii"),
        "tiger_map": "data:image/png;base64," + base64.b64encode(tiger_bytes).decode("ascii"),
        "meta": {
            "bgWidth": bg_w,
            "bgHeight": bg_h,
            "sheetWidth": sh_w,
            "sheetHeight": sh_h,
            "frameWidth": FRAME_SIZE,
            "frameHeight": FRAME_SIZE,
            "cols": GRID_COLS,
            "rows": GRID_ROWS,
            "transparentRatio": round(transparent_ratio, 4),
        },
        "frameMap": FRAME_MAP,
    }

    if os.path.exists(RAW_FEMALE_SHEET_PATH):
        f_bytes, fw, fh, f_ratio = process_sheet(RAW_FEMALE_SHEET_PATH, CLEAN_FEMALE_SHEET_PATH, 4, 2)
        bundle_obj["spritesheet_female_clean"] = "data:image/png;base64," + base64.b64encode(f_bytes).decode("ascii")
        bundle_obj["meta"]["femaleSheetWidth"] = fw
        bundle_obj["meta"]["femaleSheetHeight"] = fh
        bundle_obj["meta"]["femaleCols"] = 4
        bundle_obj["meta"]["femaleRows"] = 2
        bundle_obj["meta"]["femaleTransparentRatio"] = round(f_ratio, 4)
        print(f"[PASS] Female Clean Sheet PNG: {fw}x{fh} ({len(f_bytes)} bytes, transparent={f_ratio:.1%})")

    if os.path.exists(RAW_PROPS_SHEET_PATH):
        p_bytes, pw, ph, p_ratio = process_sheet(RAW_PROPS_SHEET_PATH, CLEAN_PROPS_SHEET_PATH, 4, 2)
        bundle_obj["spritesheet_props_clean"] = "data:image/png;base64," + base64.b64encode(p_bytes).decode("ascii")
        bundle_obj["meta"]["propsSheetWidth"] = pw
        bundle_obj["meta"]["propsSheetHeight"] = ph
        bundle_obj["meta"]["propsCols"] = 4
        bundle_obj["meta"]["propsRows"] = 2
        bundle_obj["meta"]["propsTransparentRatio"] = round(p_ratio, 4)
        bundle_obj["propsFrameMap"] = PROPS_FRAME_MAP
        print(f"[PASS] Props Clean Sheet PNG: {pw}x{ph} ({len(p_bytes)} bytes, transparent={p_ratio:.1%})")

    if os.path.exists(RAW_REBEL_SHEET_PATH):
        # Flood-fill whole sheet first so angled spears never get clipped by rigid 25% cuts
        raw_rebel = Image.open(RAW_REBEL_SHEET_PATH).convert("RGBA")
        raw_rebel = flood_fill_transparent(raw_rebel)
        raw_rebel = remove_small_components(raw_rebel, min_pixels=180, keep_largest_ratio=0.05)
        rw, rh = raw_rebel.size
        px = raw_rebel.load()
        col_has_px = [any(px[x, y][3] > 0 for y in range(rh)) for x in range(rw)]
        spans = []
        in_span = False
        start_x = 0
        for x, has in enumerate(col_has_px):
            if has and not in_span:
                in_span = True
                start_x = x
            elif not has and in_span:
                if x - start_x >= 16:
                    spans.append((start_x, x))
                in_span = False
        if in_span and rw - start_x >= 16:
            spans.append((start_x, rw))
        if len(spans) == 4:
            rebel_sheet = Image.new("RGBA", (FRAME_SIZE * 4, FRAME_SIZE), (0, 0, 0, 0))
            for idx, (lx, rx) in enumerate(spans):
                cell = raw_rebel.crop((max(0, lx - 4), 0, min(rw, rx + 4), rh))
                frame = fit_and_center(cell, FRAME_SIZE, pad=6)
                rebel_sheet.paste(frame, (idx * FRAME_SIZE, 0))
            rebel_sheet.save(CLEAN_REBEL_SHEET_PATH, "PNG")
            rb_bytes, rbw, rbh = verify_png(CLEAN_REBEL_SHEET_PATH)
            rb_alpha = list(rebel_sheet.getdata(3))
            rb_ratio = sum(1 for a in rb_alpha if a == 0) / len(rb_alpha)
            assert rb_ratio > 0.25, f"Expected transparent rebel sheet background, got {rb_ratio:.2%}"
        else:
            rb_bytes, rbw, rbh, rb_ratio = process_sheet(RAW_REBEL_SHEET_PATH, CLEAN_REBEL_SHEET_PATH, 4, 1)
        bundle_obj["spritesheet_rebel_clean"] = "data:image/png;base64," + base64.b64encode(rb_bytes).decode("ascii")
        bundle_obj["meta"]["rebelSheetWidth"] = rbw
        bundle_obj["meta"]["rebelSheetHeight"] = rbh
        bundle_obj["meta"]["rebelCols"] = 4
        bundle_obj["meta"]["rebelRows"] = 1
        bundle_obj["meta"]["rebelTransparentRatio"] = round(rb_ratio, 4)
        bundle_obj["rebelFrameMap"] = REBEL_FRAME_MAP
        print(f"[PASS] Rebel Clean Sheet PNG: {rbw}x{rbh} ({len(rb_bytes)} bytes, transparent={rb_ratio:.1%}, spans={len(spans)})")

    if os.path.exists(RAW_TYPHOON_SHEET_PATH):
        ty_size = 160
        raw_ty = Image.open(RAW_TYPHOON_SHEET_PATH).convert("RGBA")
        raw_ty = flood_fill_transparent(raw_ty)
        raw_ty = remove_small_components(raw_ty, min_pixels=180, keep_largest_ratio=0.05)
        tw, th = raw_ty.size
        tpx = raw_ty.load()
        t_col = [any(tpx[x, y][3] > 0 for y in range(th)) for x in range(tw)]
        t_spans = []
        in_s = False
        sx = 0
        for x, has in enumerate(t_col):
            if has and not in_s:
                in_s = True
                sx = x
            elif not has and in_s:
                if x - sx >= 24:
                    t_spans.append((sx, x))
                in_s = False
        if in_s and tw - sx >= 24:
            t_spans.append((sx, tw))
        ty_sheet = Image.new("RGBA", (ty_size * 4, ty_size), (0, 0, 0, 0))
        if len(t_spans) == 4:
            for idx, (lx, rx) in enumerate(t_spans):
                cell = raw_ty.crop((max(0, lx - 4), 0, min(tw, rx + 4), th))
                ty_sheet.paste(fit_and_center(cell, ty_size, pad=6), (idx * ty_size, 0))
        else:
            cw = tw // 4
            for idx in range(4):
                cell = raw_ty.crop((idx * cw, 0, tw if idx == 3 else (idx + 1) * cw, th))
                ty_sheet.paste(fit_and_center(cell, ty_size, pad=6), (idx * ty_size, 0))
        ty_sheet.save(CLEAN_TYPHOON_SHEET_PATH, "PNG")
        ty_bytes, tyw, tyh = verify_png(CLEAN_TYPHOON_SHEET_PATH)
        ty_alpha = list(ty_sheet.getdata(3))
        ty_ratio = sum(1 for a in ty_alpha if a == 0) / len(ty_alpha)
        assert ty_ratio > 0.20, f"Expected transparent typhoon sheet background, got {ty_ratio:.2%}"
        bundle_obj["spritesheet_typhoon_clean"] = "data:image/png;base64," + base64.b64encode(ty_bytes).decode("ascii")
        bundle_obj["meta"]["typhoonFrameWidth"] = ty_size
        bundle_obj["meta"]["typhoonFrameHeight"] = ty_size
        bundle_obj["meta"]["typhoonFrames"] = 4
        bundle_obj["meta"]["typhoonTransparentRatio"] = round(ty_ratio, 4)
        print(f"[PASS] Typhoon Clean Sheet PNG: {tyw}x{tyh} ({len(ty_bytes)} bytes, transparent={ty_ratio:.1%}, spans={len(t_spans)})")

    if os.path.exists(RAW_FARM_SHEET_PATH):
        farm_size = 160
        farm_pad = 8
        raw_farm = Image.open(RAW_FARM_SHEET_PATH).convert("RGBA")
        raw_farm = flood_fill_transparent(raw_farm)
        raw_farm = remove_small_components(raw_farm, min_pixels=180, keep_largest_ratio=0.05)
        fmw, fmh = raw_farm.size
        fpx = raw_farm.load()
        f_col = [any(fpx[x, y][3] > 0 for y in range(fmh)) for x in range(fmw)]
        f_spans = []
        in_fs = False
        fsx = 0
        for x, has in enumerate(f_col):
            if has and not in_fs:
                in_fs = True
                fsx = x
            elif not has and in_fs:
                if x - fsx >= 24:
                    f_spans.append((fsx, x))
                in_fs = False
        if in_fs and fmw - fsx >= 24:
            f_spans.append((fsx, fmw))
        if len(f_spans) != 4:
            fcw = fmw // 4
            f_spans = [(i * fcw, fmw if i == 3 else (i + 1) * fcw) for i in range(4)]
        gb = raw_farm.getbbox()
        global_y0, global_y1 = (gb[1], gb[3]) if gb else (0, fmh)
        max_cw = max(max(1, rx - lx) for lx, rx in f_spans)
        max_ch = max(1, global_y1 - global_y0)
        shared_scale = min((farm_size - farm_pad * 2) / max_cw, (farm_size - farm_pad * 2) / max_ch)
        farm_sheet = Image.new("RGBA", (farm_size * 4, farm_size), (0, 0, 0, 0))
        for idx, (lx, rx) in enumerate(f_spans):
            cell = raw_farm.crop((lx, global_y0, rx, global_y1))
            cw, ch = cell.size
            nw = max(1, int(round(cw * shared_scale)))
            nh = max(1, int(round(ch * shared_scale)))
            resized = cell.resize((nw, nh), Image.Resampling.NEAREST)
            ox = idx * farm_size + (farm_size - nw) // 2
            oy = (farm_size - nh) // 2
            farm_sheet.paste(resized, (ox, oy), resized)
        farm_sheet.save(CLEAN_FARM_SHEET_PATH, "PNG")
        fm_bytes, fm_w, fm_h = verify_png(CLEAN_FARM_SHEET_PATH)
        fm_alpha = list(farm_sheet.getdata(3))
        fm_ratio = sum(1 for a in fm_alpha if a == 0) / len(fm_alpha)
        assert fm_ratio > 0.25, f"Expected transparent farm sheet background, got {fm_ratio:.2%}"
        bundle_obj["spritesheet_farm_clean"] = "data:image/png;base64," + base64.b64encode(fm_bytes).decode("ascii")
        bundle_obj["meta"]["farmFrameWidth"] = farm_size
        bundle_obj["meta"]["farmFrameHeight"] = farm_size
        bundle_obj["meta"]["farmFrames"] = 4
        bundle_obj["meta"]["farmTransparentRatio"] = round(fm_ratio, 4)
        print(f"[PASS] Farm Clean Sheet PNG: {fm_w}x{fm_h} ({len(fm_bytes)} bytes, transparent={fm_ratio:.1%}, spans={len(f_spans)})")

    if os.path.exists(ENDING_PALACE_PATH):
        ep_bytes, epw, eph = verify_png(ENDING_PALACE_PATH)
        bundle_obj["ending_palace_art"] = "data:image/png;base64," + base64.b64encode(ep_bytes).decode("ascii")
        print(f"[PASS] Ending Palace PNG: {epw}x{eph} ({len(ep_bytes)} bytes)")

    if os.path.exists(ENDING_RAFT_PATH):
        er_bytes, erw, erh = verify_png(ENDING_RAFT_PATH)
        bundle_obj["ending_raft_art"] = "data:image/png;base64," + base64.b64encode(er_bytes).decode("ascii")
        print(f"[PASS] Ending Raft PNG: {erw}x{erh} ({len(er_bytes)} bytes)")

    for key, fname in CUTSCENE_ASSETS:
        fpath = os.path.join(ROOT, "assets", fname)
        if os.path.exists(fpath):
            c_bytes, cw, ch = verify_png(fpath)
            bundle_obj[key] = "data:image/png;base64," + base64.b64encode(c_bytes).decode("ascii")
            print(f"[PASS] Cutscene PNG ({key}): {cw}x{ch} ({len(c_bytes)} bytes)")

    js = (
        "(function (root) {\n"
        "  'use strict';\n"
        "  var bundle = " + json.dumps(bundle_obj, indent=2) + ";\n"
        "  if (typeof module === 'object' && module.exports) {\n"
        "    module.exports = bundle;\n"
        "  }\n"
        "  if (root && typeof root === 'object') {\n"
        "    root.SnowmanAssetBundle = bundle;\n"
        "  }\n"
        "})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));\n"
    )
    with open(BUNDLE_PATH, "w", encoding="utf-8") as f:
        f.write(js)

    print(f"[PASS] BG PNG: {bg_w}x{bg_h} ({len(bg_bytes)} bytes)")
    print(f"[PASS] Clean Sheet PNG: {sh_w}x{sh_h} ({len(sh_bytes)} bytes, transparent={transparent_ratio:.1%})")
    print(f"[PASS] Zero-CORS Bundle written: {BUNDLE_PATH} ({len(js)} bytes)")


if __name__ == "__main__":
    main()
