"""Read bounded ZIP members in memory. Never extract paths or execute archive code."""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import stat
import sys
import zipfile

MIB = 1024 * 1024


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON key: " + key)
        result[key] = value
    return result


def load(path):
    if path.stat().st_size > 32 * MIB:
        raise ValueError("ZIP exceeds 32 MiB")
    data = path.read_bytes()
    files = {}
    seen = set()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if len(archive.filelist) > 6000 or sum(i.file_size for i in archive.filelist) > 64 * MIB:
            raise ValueError("Excessive ZIP entries or expanded size")
        for item in archive.filelist:
            name = item.filename
            if (name != item.orig_filename or "\\" in name or ":" in name or
                    any(part in ("", ".", "..") for part in name.rstrip("/").split("/")) or
                    name.casefold() in seen or stat.S_ISLNK(item.external_attr >> 16) or
                    item.flag_bits & 1 or item.file_size > 16 * MIB):
                raise ValueError("Unsafe, duplicate or oversized ZIP entry: " + name)
            seen.add(name.casefold())
            if item.is_dir():
                continue
            raw = archive.read(item)
            if name.endswith(".json"):
                files[name] = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique)
            elif name == "findings.csv":
                reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
                if reader.fieldnames != ["id", "bank", "issue", "original", "suggested_text", "suggested_answer", "reason"]:
                    raise ValueError("Unexpected findings columns")
                files[name] = list(reader)
            elif name == "patterns.md":
                files[name] = raw.decode("utf-8-sig")
    return hashlib.sha256(data).hexdigest(), files


def audit(files, path, original):
    cp = files["checkpoint.json"]
    count = cp["completed_rounds"]
    if not isinstance(count, int) or not 1 <= count <= 2000 or cp["next_round"] != count + 1:
        raise ValueError("Invalid audit checkpoint")
    if not original:
        name = cp["archive"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]+\.zip", name):
            raise ValueError("Specify the original ZIP with --source")
        original = path.with_name(name)
        if original.is_symlink():
            raise ValueError("Linked source refused")
    digest, source = load(original)
    if digest != cp["archive_sha256"]:
        raise ValueError("Original audit ZIP checksum mismatch")
    ids, cards, findings, examples = [], [], [], []
    for n in range(1, count + 1):
        suffix = f"{n:03}.json"
        report = files["rounds/" + suffix]
        blind = files["blind/" + suffix]
        prompts = source["prompts/" + suffix]
        keys = source["keys/" + suffix]
        order = [p["id"] for p in prompts]
        if (report["round"] != n or not order or report["processed_ids"] != order or
                [p["id"] for p in blind] != order or [k["id"] for k in keys] != order):
            raise ValueError(f"Round {n} ID mismatch")
        for p, k, b in zip(prompts, keys, blind):
            if p["prompt"] != b["prompt"] or p["bank"] != b["bank"]:
                raise ValueError("Blind response prompt mismatch: " + p["id"])
            cards.append(dict(prompt=p, key=k, blind=b, round=n))
        if any(row["id"] not in order for row in report["findings"] + report["equivalents"]):
            raise ValueError(f"Unexpected finding in round {n}")
        ids.extend(order)
        findings.extend(report["findings"])
        examples.extend(report["equivalents"])
    if (cp["processed_ids"] != ids or len(set(ids)) != len(ids) or
            findings != files["findings.csv"] or examples != files["equivalent-answers.json"]):
        raise ValueError("Cumulative audit disagrees with round data")
    return dict(kind="audit", cards=cards, checkpoint=cp, findings=findings, examples=examples,
                patterns=files.get("patterns.md", ""))


def generation(files):
    packs = []
    for name, pack in files.items():
        match = re.fullmatch(r"(?:playable/)?((anime-s5k|general-s5k|bruh-wtf-dot)-\d{3,})\.json", name)
        if not match:
            if isinstance(pack, dict) and "questions" in pack and name.startswith("playable/"):
                raise ValueError("Unsupported playable file: " + name)
            continue
        pid, series = match.groups()
        bank = series.split("-")[0]
        if pack["contentPackId"] != pid or not isinstance(pack["questions"], list):
            raise ValueError("Malformed pack or filename mismatch: " + name)
        notes = [files[p + pid + "-review.json"] for p in ("", "review/", "evidence/")
                 if p + pid + "-review.json" in files]
        if len(notes) > 1 or (notes and notes[0].get("contentPackId", pid) != pid):
            raise ValueError("Conflicting review metadata: " + pid)
        packs.append(dict(bank=bank, pack=pack, review=notes[0] if notes else {}))
    if not packs or len({p["bank"] for p in packs}) != 1:
        raise ValueError("Expected one supported generation bank per ZIP")
    holds = [s["candidateId"] for s in files.get("general-s5k-overlap-review.json", {}).get("newCandidateSignals", [])
             if s.get("disposition") == "hold"]
    holds.extend(s["question"]["id"] for s in files.get("excluded/held-drafts.json", []))
    cp = files.get("checkpoint.json", files.get("general-s5k-checkpoint.json", {}))
    if cp.get("heldForEditorialReview", 0) > len(holds):
        raise ValueError("Missing hold records")
    total = sum(len(p["pack"]["questions"]) for p in packs)
    expected = cp.get("newCandidateCount", cp.get("savedCount", cp.get("totalNewCandidates", total)))
    if not total or total > 15000 or expected != total:
        raise ValueError("Invalid candidate count or incomplete checkpoint")
    return dict(kind="generation", packs=packs, holds=holds, franchises=files.get("franchises.json", []))


def main():
    path = Path(sys.argv[1])
    digest, files = load(path)
    if "findings.csv" in files:
        result = audit(files, path, Path(sys.argv[2]) if len(sys.argv) > 2 else None)
    else:
        result = generation(files)
    result["archiveSha256"] = digest
    json.dump(result, sys.stdout, ensure_ascii=True, allow_nan=False)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        sys.exit(f"Import failed: {type(error).__name__}: {error}")
