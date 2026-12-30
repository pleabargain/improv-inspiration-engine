#!/usr/bin/env python3
"""Scrape all games from improvencyclopedia.org into src/data/encyclopediaGames.json.

Run: python3 scripts/scrape-improv-encyclopedia.py
"""
import concurrent.futures
import html
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path('/tmp/ie-pages')
INDEX_URL = 'https://improvencyclopedia.org/games/index.html'
OUT = ROOT / 'src' / 'data' / 'encyclopediaGames.json'


def fetch(url, tries=3):
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Sokkyo scraper)'})
            with urllib.request.urlopen(req, timeout=30) as res:
                return res.read().decode('utf-8', 'replace')
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(0.6 * (attempt + 1))
    print('FAILED', url, last, file=sys.stderr)
    return ''


def cached_fetch(url, name):
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if path.exists() and path.stat().st_size > 0:
        return path.read_text(encoding='utf-8', errors='replace')
    text = fetch(url)
    if text:
        path.write_text(text, encoding='utf-8')
    return text


def clean_text(fragment):
    text = re.sub(r'<(script|style)[^>]*>.*?</\1>', ' ', fragment, flags=re.S | re.I)
    text = re.sub(r'<br\s*/?>', '\n', text, flags=re.I)
    text = re.sub(r'</(p|li|div|ul|ol|h\d)>', '\n', text, flags=re.I)
    text = re.sub(r'<[^>]+>', ' ', text)
    text = html.unescape(text)
    text = text.replace('\xa0', ' ').replace('\r', '')
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r' *\n *', '\n', text)
    text = re.sub(r'\n{2,}', '\n', text)
    return text.strip()


def parse_game(url, page):
    h1 = re.search(r'<h1[^>]*>(.*?)</h1>', page, flags=re.S)
    if not h1:
        return None
    name = clean_text(h1.group(1)).replace('\n', ' ')
    article = re.search(r'<article[^>]*>(.*?)</article>', page, flags=re.S)
    body = article.group(1) if article else ''
    body = re.sub(r'<p class="print-action">.*?</p>', ' ', body, flags=re.S)
    body = re.sub(r'</h3>', '\n', body, flags=re.I)
    desc = clean_text(body)
    # Drop a leading "Description" heading if it is still there.
    desc = re.sub(r'^Description\s*\n?', '', desc).strip()
    cats = re.findall(r'categories//([^"]+)\.html"', page)
    cats = [html.unescape(c).replace('_', ' ') for c in cats]
    seen = []
    for c in cats:
        if c not in seen:
            seen.append(c)
    if not seen:
        seen.append('Other')
    if not desc:
        return None
    return {
        'name': name,
        'desc': desc,
        'categories': seen,
        'url': url.replace('http://', 'https://').replace('/games//', '/games/'),
    }


def main():
    index_page = cached_fetch(INDEX_URL, '_index.html')
    links = re.findall(r'href="(http://improvencyclopedia\.org/games/[^"]+)"', index_page)
    urls = []
    for link in links:
        if link not in urls:
            urls.append(link)
    print('games in index:', len(urls))

    def work(url):
        slug = re.sub(r'[^A-Za-z0-9._()-]+', '_', url.rsplit('/', 1)[-1])
        page = cached_fetch(url, slug)
        if not page:
            return None
        return parse_game(url, page)

    games = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        for item in pool.map(work, urls):
            if item:
                games.append(item)

    games.sort(key=lambda g: g['name'].lower())
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(games, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('games parsed:', len(games))
    # Quick summary of categories.
    counts = {}
    for g in games:
        for c in g['categories']:
            counts[c] = counts.get(c, 0) + 1
    for c, n in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])):
        print(f'  {n:3d} {c}')


if __name__ == '__main__':
    main()
