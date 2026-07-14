#!/usr/bin/env python3
"""Generate the complete Word Planet audio pack with edge-tts."""

from __future__ import annotations

import argparse
import asyncio
import json
import re
from pathlib import Path

import edge_tts


VOICE = "zh-CN-XiaoxiaoNeural"
RATE = "-12%"
SPEAKING_OVERRIDES = {
    "PS": "P. S.",
    "X-ray": "X ray",
    "a mix of…": "a mix of",
}


def load_words(data_file: Path) -> list[str]:
    source = data_file.read_text(encoding="utf-8")
    rows_start = source.index("const rows:")
    rows_end = source.index("export const words:")
    rows_source = source[rows_start:rows_end]
    matches = re.findall(
        r'\["([^"]+)",\s*"[^"]+"(?:,\s*"[^"]+")?\]', rows_source
    )
    if len(matches) != 93:
        raise RuntimeError(f"Expected 93 vocabulary items, found {len(matches)}")
    return matches


async def generate_one(
    semaphore: asyncio.Semaphore,
    text: str,
    output: Path,
) -> None:
    spoken_text = SPEAKING_OVERRIDES.get(text, text).replace("’", "'")
    async with semaphore:
        for attempt in range(1, 4):
            try:
                communicator = edge_tts.Communicate(
                    spoken_text,
                    VOICE,
                    rate=RATE,
                )
                await communicator.save(str(output))
                if output.stat().st_size < 500:
                    raise RuntimeError("Generated audio file is unexpectedly small")
                return
            except Exception:
                if attempt == 3:
                    raise
                await asyncio.sleep(attempt * 1.5)


async def build_pack(project: Path, concurrency: int) -> None:
    words = load_words(project / "app" / "data.ts")
    output_dir = project / "public" / "audio" / "xiaoxiao"
    output_dir.mkdir(parents=True, exist_ok=True)
    semaphore = asyncio.Semaphore(concurrency)
    tasks = []
    manifest = {}

    for index, word in enumerate(words, start=1):
        filename = f"w{index:03d}.mp3"
        manifest[word] = f"/audio/xiaoxiao/{filename}"
        tasks.append(generate_one(semaphore, word, output_dir / filename))

    await asyncio.gather(*tasks)
    metadata = {
        "voice": VOICE,
        "rate": RATE,
        "count": len(words),
        "audio": manifest,
    }
    (output_dir / "manifest.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--project", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--concurrency", type=int, default=5)
    args = parser.parse_args()
    asyncio.run(build_pack(args.project.resolve(), max(1, args.concurrency)))


if __name__ == "__main__":
    main()

