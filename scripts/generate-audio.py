"""Generate TTS audio for every vocabulary word and system sound.

File names follow src/lib/audio/keys.ts: words by id ({id}_en.mp3, {id}_cs.mp3),
system sounds by id with hyphens ({key}_{lang}.mp3). Vocabulary files are found
like tests/unit/content.test.ts finds them: every words.json under static/.

static/audio/manifest.json records the text each file says. A file is generated
when it is missing or its text changed; an existing file without a manifest entry
is taken as correct and recorded. Files of words and sounds that are gone
(any mp3 no word or sound needs) are deleted with their entries, so a word that comes back is generated anew.
Each file is written to a temporary name and moved in place only when complete,
and the manifest is saved after every file, so an interrupted run loses nothing
and never leaves a broken file that a later run would take as correct.
Delete a file to regenerate it anyway.

Usage: python scripts/generate-audio.py [--dry-run]
Needs (only when something is generated): pip install edge-tts pydub audioop-lts,
and ffmpeg and ffprobe on PATH.
"""
import argparse
import asyncio
import json
import os
import shutil
import sys

sys.stdout.reconfigure(encoding='utf-8')

ROOT_DIR = os.path.normpath(os.path.join(os.path.dirname(__file__), '..'))
STATIC_DIR = os.path.join(ROOT_DIR, 'static')
AUDIO_DIR = os.path.join(STATIC_DIR, 'audio')
MANIFEST = os.path.join(AUDIO_DIR, 'manifest.json')
SOUNDS_JSON = os.path.join(ROOT_DIR, 'src', 'lib', 'data', 'sounds.json')

VOICES = {'en': 'en-GB-SoniaNeural', 'cs': 'cs-CZ-VlastaNeural'}


def word_files():
    """Every words.json under static/, as the content tests find them."""
    found = []
    for dirpath, _dirs, files in os.walk(STATIC_DIR):
        if 'words.json' in files:
            found.append(os.path.join(dirpath, 'words.json'))
    return sorted(found)


def jobs():
    """(manifest key, language, text) for every audio file the app plays."""
    result = []
    texts_by_id = {}
    for path in word_files():
        with open(path, encoding='utf-8') as f:
            for category in json.load(f):
                for w in category['words']:
                    say = w.get('say', {})
                    texts = (say.get('en', w['en']), say.get('cs', w['cz']))
                    seen = texts_by_id.setdefault(w['id'], texts)
                    if seen != texts:
                        sys.exit(f"id {w['id']} has two spoken texts: {seen} and {texts} ({path})")
    for word_id, (en, cz) in sorted(texts_by_id.items()):
        for lang, text in (('en', en), ('cs', cz)):
            key = f'words/{word_id}_{lang}.mp3'
            result.append((key, lang, text))
    with open(SOUNDS_JSON, encoding='utf-8') as f:
        for s in json.load(f):
            key = f"system/{s['id'].replace('_', '-')}_{s['language']}.mp3"
            result.append((key, s['language'], s['text']))
    return result


def trim_silence(path, silence_thresh=-50, chunk_size=10, keep_start=30, keep_end=120):
    """Cut the long silence around the phrase, keeping a short lead-in and a tail:
    a word's last sounds (the k in duck, a fading vowel) are quieter than its start,
    and cutting right at the threshold clipped them."""
    from pydub import AudioSegment
    from pydub.silence import detect_leading_silence

    audio = AudioSegment.from_mp3(path)
    start = detect_leading_silence(audio, silence_threshold=silence_thresh, chunk_size=chunk_size)
    end = detect_leading_silence(audio.reverse(), silence_threshold=silence_thresh, chunk_size=chunk_size)
    start = max(0, start - keep_start)
    stop = min(len(audio), len(audio) - end + keep_end)
    if start >= stop:
        raise ValueError(f'{path}: only silence, nothing to keep')
    audio[start:stop].fade_out(min(80, keep_end)).export(path, format='mp3')


async def generate(text, voice, path, retries=3):
    import edge_tts

    tmp = path + '.part'
    try:
        for attempt in range(retries):
            try:
                await edge_tts.Communicate(text, voice).save(tmp)
                trim_silence(tmp)
                os.replace(tmp, path)
                return
            except Exception as e:
                if attempt == retries - 1:
                    raise
                wait = (attempt + 1) * 5
                print(f'  retry in {wait}s ({e})')
                await asyncio.sleep(wait)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def save_manifest(manifest):
    tmp = MANIFEST + '.part'
    with open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dict(sorted(manifest.items())), f, ensure_ascii=False, indent=2)
        f.write('\n')
    os.replace(tmp, MANIFEST)


async def main(dry_run):
    manifest = {}
    if os.path.exists(MANIFEST):
        with open(MANIFEST, encoding='utf-8') as f:
            manifest = json.load(f)

    todo = []
    adopted = 0
    all_jobs = jobs()
    wanted = {key for key, _lang, _text in all_jobs}
    on_disk = {
        os.path.relpath(os.path.join(dirpath, name), AUDIO_DIR).replace(os.sep, '/')
        for dirpath, _dirs, files in os.walk(AUDIO_DIR)
        for name in files
        if name.endswith('.mp3')
    }
    # Entries and files of words and sounds that are gone, recorded or not.
    dropped = sorted((set(manifest) | on_disk) - wanted)
    for key, lang, text in all_jobs:
        path = os.path.join(AUDIO_DIR, *key.split('/'))
        exists = os.path.exists(path)
        if exists and key not in manifest:
            manifest[key] = text
            adopted += 1
        elif not exists or manifest[key] != text:
            todo.append((key, lang, text, path))

    print(f'{len(todo)} to generate, {adopted} existing files recorded, {len(dropped)} removed')
    for key, _lang, text, _path in todo:
        print(f'  {key}: {text}')
    for key in dropped:
        print(f'  remove {key}')
    if dry_run:
        return

    missing = [tool for tool in ('ffmpeg', 'ffprobe') if not shutil.which(tool)]
    if todo and missing:
        sys.exit(f"{' and '.join(missing)} not on PATH (pydub needs both)")

    # A file left by a killed run, or of a word that is gone, must not be adopted later.
    for dirpath, _dirs, files in os.walk(AUDIO_DIR):
        for name in files:
            if name.endswith('.part'):
                os.remove(os.path.join(dirpath, name))
    for key in dropped:
        # Only files found under static/audio are deleted; a manifest key never names a path.
        if key in on_disk:
            os.remove(os.path.join(AUDIO_DIR, *key.split('/')))
        manifest.pop(key, None)

    save_manifest(manifest)
    for i, (key, lang, text, path) in enumerate(todo, 1):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        await generate(text, VOICES[lang], path)
        manifest[key] = text
        save_manifest(manifest)
        print(f'[{i}/{len(todo)}] {key}')
        await asyncio.sleep(1)

    print('Done!')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Generate TTS audio for words and system sounds.')
    parser.add_argument('--dry-run', action='store_true', help='list the work, write nothing')
    asyncio.run(main(parser.parse_args().dry_run))
