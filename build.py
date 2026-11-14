#!/usr/bin/env python3
"""Build the extension into ONE versioned, reproducible zip — the single command a release runs.

    python3 build.py --version 0.1.0          # dist/owner-session-0.1.0.zip, the Chrome Web Store build
    python3 build.py                          # the version from the tag in $RELEASE_TAG / $GITHUB_REF_NAME,
                                              #   owner-session-v<x.y.z> (the release pipeline's form)
    python3 build.py --version 0.1.0 --dev    # adds `key` (extension-key.pub): unzip it and "Load unpacked"

Standard library only; no secret is read, and none can be in the bundle (refused below).

⚠ REPRODUCIBLE: the same src/ and version give the same bytes — sorted entries, a fixed timestamp, fixed modes.
  tests/test_build.py rebuilds twice and compares the sha256.
⚠ THE STORE BUILD CARRIES NO `key`. The Chrome Web Store refuses an upload that carries one and assigns the item's
  ID itself; `--dev` adds it from extension-key.pub (a PUBLIC key) only so a copy loaded unpacked has a known ID
  (the authentik redirect URI names it). Once the store item exists, extension-key.pub becomes the STORE's public
  key (dashboard → Package → View public key), so unpacked and store builds share one ID (AGENTS.md, "First release").

── PUBLISH HOOK ─────────────────────────────────────────────────────────────────────────────────────────────────
This script builds; it never uploads. Publishing is the estate's generic extension-release pipeline (CI on a tag
→ this build → Chrome Web Store API upload + publish, credentials from the estate's secret store; proposed by
session market-research, 2026-11-14). Its inputs here are store.json beside this file (the item id, filled in
after the owner creates the item) and the zip this prints. Nothing in this directory holds a store credential.
─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import re
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "src"
DIST = HERE / "dist"
KEY_FILE = HERE / "extension-key.pub"   # PUBLIC: fixes an unpacked copy's ID (kjkh…); never a private key
NAME = "owner-session"
TAG = re.compile(rf"^{NAME}-v(\d+\.\d+\.\d+)$")
ALLOWED_SUFFIXES = {".js", ".html", ".css", ".json", ".png"}
FORBIDDEN = [re.compile(p) for p in (r"client_secret", r"-----BEGIN [A-Z ]*PRIVATE KEY", r"\bsk-[A-Za-z0-9]{20,}")]
FIXED_TIME = (1980, 1, 1, 0, 0, 0)


class BuildError(Exception):
    pass


def resolve_version(arg: str | None, env: dict[str, str]) -> str:
    if arg:
        v = arg
    else:
        tag = env.get("RELEASE_TAG") or env.get("GITHUB_REF_NAME") or ""
        m = TAG.match(tag)
        if not m:
            raise BuildError(f"no --version and no {NAME}-v<x.y.z> tag in $RELEASE_TAG/$GITHUB_REF_NAME (got {tag!r})")
        v = m.group(1)
    # Chrome: one to four dot-separated integers, each 0-65535, no leading zeros. We use three.
    if not re.fullmatch(r"(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})", v) or \
            any(int(p) > 65535 for p in v.split(".")):
        raise BuildError(f"{v!r} is not a Chrome extension version <major>.<minor>.<patch>")
    return v


def files(src: Path) -> list[Path]:
    out = sorted(p for p in src.rglob("*") if p.is_file())
    for p in out:
        if p.suffix not in ALLOWED_SUFFIXES:
            raise BuildError(f"{p.relative_to(src)}: not a file type the bundle ships ({sorted(ALLOWED_SUFFIXES)})")
    return out


def dev_key(path: Path = KEY_FILE) -> str:
    """The manifest `key` for an unpacked copy: the PUBLIC key's DER, base64, from the PEM beside this file."""
    lines = path.read_text(encoding="ascii").strip().splitlines()
    if lines[0] != "-----BEGIN PUBLIC KEY-----" or lines[-1] != "-----END PUBLIC KEY-----":
        raise BuildError(f"{path.name} is not a PEM public key")
    return "".join(lines[1:-1])


def build(version: str, dev: bool = False, src: Path = SRC, dist: Path = DIST) -> Path:
    manifest = json.loads((src / "manifest.json").read_text(encoding="utf-8"))
    manifest["version"] = version
    if "key" in manifest:
        raise BuildError("src/manifest.json carries `key` — it lives in extension-key.pub, and the store refuses it")
    if dev:
        manifest["key"] = dev_key()
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p in files(src):
            rel = p.relative_to(src).as_posix()
            data = (json.dumps(manifest, indent=2) + "\n").encode() if rel == "manifest.json" else p.read_bytes()
            if p.suffix != ".png":
                text = data.decode("utf-8")
                for f in FORBIDDEN:
                    if f.search(text):
                        raise BuildError(f"{rel}: matches {f.pattern!r} — a credential has no place in the bundle")
            info = zipfile.ZipInfo(rel, date_time=FIXED_TIME)
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, data, compresslevel=9)
    dist.mkdir(exist_ok=True)
    out = dist / f"{NAME}-{version}{'-dev' if dev else ''}.zip"
    out.write_bytes(buf.getvalue())
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--version")
    ap.add_argument("--dev", action="store_true", help="add the manifest key from extension-key.pub (for Load unpacked)")
    args = ap.parse_args(argv)
    try:
        out = build(resolve_version(args.version, dict(os.environ)), dev=args.dev)
    except BuildError as e:
        print(f"build.py: {e}", file=sys.stderr)
        return 1
    print(f"{out.relative_to(HERE)}  sha256 {hashlib.sha256(out.read_bytes()).hexdigest()}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
