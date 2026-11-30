"""Refresh the Wikipedia module inventory. Route matches are reviewed separately."""

import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen


CATEGORY = 'Category:Japan rail succession modules'
WIKIPEDIA = 'https://en.wikipedia.org'
MODULE_PREFIX = 'Module:Adjacent stations/'
LINE_ICON = re.compile(r'''(?m)^\s*\[(["'])icon\1\]\s*=\s*["']\[\[(?:File|Image):([^|\]\r\n]+)''', re.I)


def query(**parameters):
    parameters.update(action='query', format='json', formatversion=2, maxlag=5)
    url = f'{WIKIPEDIA}/w/api.php?{urlencode(parameters)}'
    request = Request(url, headers={
        'User-Agent': 'JapanRailMap/1.0 (https://github.com/yanjinrong1/JapanJRInteractiveMap)',
    })
    with urlopen(request, timeout=60) as response:
        result = json.load(response)
    if 'error' in result:
        raise RuntimeError(result['error'])
    return result


def module_titles():
    continuation = {}
    while True:
        result = query(list='categorymembers', cmtitle=CATEGORY, cmnamespace=828, cmlimit='max', **continuation)
        for item in result['query']['categorymembers']:
            if item['title'].startswith(MODULE_PREFIX):
                yield item['title']
        continuation = result.get('continue')
        if not continuation:
            break


def crawl():
    titles = sorted(set(module_titles()))
    modules = {}
    for start in range(0, len(titles), 20):
        result = query(titles='|'.join(titles[start:start + 20]), prop='revisions', rvprop='content', rvslots='main')
        for page in result['query']['pages']:
            content = page['revisions'][0]['slots']['main']['content']
            files = {file.strip().replace('_', ' ') for _, file in LINE_ICON.findall(content)}
            modules[page['title'].removeprefix(MODULE_PREFIX)] = sorted(files)
    if len(modules) != len(titles) or not modules:
        raise RuntimeError('The module inventory is incomplete')
    return {'category': f'{WIKIPEDIA}/wiki/{CATEGORY.replace(" ", "_")}', 'modules': modules}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    default = Path(__file__).resolve().parents[1] / 'public-japan/japan/route-icon-sources.json'
    parser.add_argument('--output', type=Path, default=default)
    output = parser.parse_args().output
    output.write_text(json.dumps(crawl(), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
