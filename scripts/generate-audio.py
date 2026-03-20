"""Generate TTS audio files for all vocabulary words and system sounds."""
import asyncio
import json
import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

# Add ffmpeg to PATH
FFMPEG_DIR = r'C:\Users\sliva\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin'
os.environ['PATH'] = FFMPEG_DIR + ';' + os.environ['PATH']

import edge_tts
from pydub import AudioSegment
from pydub.silence import detect_leading_silence

ROOT_DIR = os.path.join(os.path.dirname(__file__), '..')
WORDS_DIR = os.path.join(ROOT_DIR, 'static', 'audio', 'words')
SYSTEM_DIR = os.path.join(ROOT_DIR, 'static', 'audio', 'system')
WORDS_JSON = os.path.join(ROOT_DIR, 'static', 'words.json')
SOUNDS_JSON = os.path.join(ROOT_DIR, 'src', 'lib', 'data', 'sounds.json')

EN_VOICE = 'en-GB-SoniaNeural'
CZ_VOICE = 'cs-CZ-VlastaNeural'


def trim_silence(path, silence_thresh=-40, chunk_size=10):
    audio = AudioSegment.from_mp3(path)
    orig_len = len(audio)
    start_trim = detect_leading_silence(audio, silence_threshold=silence_thresh, chunk_size=chunk_size)
    end_trim = detect_leading_silence(audio.reverse(), silence_threshold=silence_thresh, chunk_size=chunk_size)
    trimmed = audio[start_trim:len(audio) - end_trim]
    trimmed.export(path, format='mp3')
    return f'{orig_len}ms -> {len(trimmed)}ms'


async def generate_one(text, voice, output_path, retries=3):
    for attempt in range(retries):
        try:
            communicate = edge_tts.Communicate(text, voice)
            await communicate.save(output_path)
            return
        except Exception as e:
            if attempt < retries - 1:
                wait = (attempt + 1) * 5
                print(f'  retry in {wait}s ({e})')
                await asyncio.sleep(wait)
            else:
                raise


async def generate_file(text, voice, path):
    """Returns (generated: bool, status: str)."""
    name = os.path.basename(path)
    if os.path.exists(path):
        return False, f'{name} (exists)'
    await generate_one(text, voice, path)
    info = trim_silence(path)
    return True, f'{name} ({info})'


async def main():
    os.makedirs(WORDS_DIR, exist_ok=True)
    os.makedirs(SYSTEM_DIR, exist_ok=True)

    # --- Word audio ---
    with open(WORDS_JSON, 'r', encoding='utf-8') as f:
        categories = json.load(f)

    words = {}
    for cat in categories:
        for w in cat['words']:
            key = w['en'].lower()
            if key not in words:
                words[key] = w

    total = len(words)
    print(f'=== Words ({total}) ===\n')

    for i, (key, w) in enumerate(words.items(), 1):
        file_key = key.replace(' ', '-')

        gen_en, status_en = await generate_file(w['en'], EN_VOICE, os.path.join(WORDS_DIR, f'{file_key}_en.mp3'))
        gen_cs, status_cs = await generate_file(w['cz'], CZ_VOICE, os.path.join(WORDS_DIR, f'{file_key}_cs.mp3'))

        print(f'[{i}/{total}] {w["en"]} / {w["cz"]} | {status_en}, {status_cs}')

        if gen_en or gen_cs:
            await asyncio.sleep(1)

    # --- System sounds ---
    with open(SOUNDS_JSON, 'r', encoding='utf-8') as f:
        system_sounds = json.load(f)

    print(f'\n=== System sounds ({len(system_sounds)}) ===\n')

    for s in system_sounds:
        voice = EN_VOICE if s['language'] == 'en' else CZ_VOICE
        file_key = s['id'].replace('_', '-')
        path = os.path.join(SYSTEM_DIR, f'{file_key}_{s["language"]}.mp3')

        generated, status = await generate_file(s['text'], voice, path)
        print(f'{s["id"]} | {status}')

        if generated:
            await asyncio.sleep(1)

    print('Done!')


if __name__ == '__main__':
    asyncio.run(main())
