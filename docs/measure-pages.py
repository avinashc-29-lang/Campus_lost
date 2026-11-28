"""
Reads the pass-1 PDF and writes docs/pagenums.json: the printed page number of
every heading, figure and table listed in the table of contents.

The cover page carries no number; the front matter starts at 1 (certificate)
and the body restarts at 1 (chapter 1). The printed number is therefore the PDF
page index minus the cover, and for the body minus the body offset.
"""
import json
import re
import sys

import pymupdf

PDF = sys.argv[1] if len(sys.argv) > 1 else '/tmp/pass1/report-pass1.pdf'
OUT = '/scratch/work/campus-lost-and-found/docs/pagenums.json'

doc = pymupdf.open(PDF)
raw = [re.sub(r'\s+', ' ', p.get_text()) for p in doc]
pages = [t.lower() for t in raw]


def find(needle, start=0):
    needle = needle.lower()
    for i in range(start, len(pages)):
        if needle in pages[i]:
            return i
    return None


# The body starts at the "CHAPTER 1" heading. \b keeps "chapter 10" out.
body_start = next((i for i, t in enumerate(pages) if re.search(r'chapter 1\b', t)), None)
if body_start is None:
    raise SystemExit('could not locate the start of the body')

front_keys = {
    'fm-cert': 'bonafide certificate',
    'fm-decl': 'declaration',
    'fm-ack': 'acknowledgement',
    'fm-abs': 'abstract',
    'fm-toc': 'table of contents',
    'fm-lof': 'list of figures',
    'fm-lot': 'list of tables',
    'fm-abbr': 'list of abbreviations',
}

# Chapter and appendix headings are upper case in the body; the running text
# refers to them in title case ("Chapter 2 analyses ..."), so matching the upper
# case form removes the ambiguity.
body_upper_keys = {
    'ch1': 'CHAPTER 1', 'ch2': 'CHAPTER 2', 'ch3': 'CHAPTER 3', 'ch4': 'CHAPTER 4',
    'ch5': 'CHAPTER 5', 'ch6': 'CHAPTER 6', 'ch7': 'CHAPTER 7', 'ch8': 'CHAPTER 8',
    'ch9': 'CHAPTER 9', 'ch10': 'CHAPTER 10',
    'refs': 'REFERENCES',
    'appa': 'APPENDIX A', 'appb': 'APPENDIX B', 'appc': 'APPENDIX C', 'appd': 'APPENDIX D',
}

body_keys = {
    's1.1': '1.1 background and motivation', 's1.2': '1.2 problem statement',
    's1.3': '1.3 objectives of the project', 's1.4': '1.4 scope of the project',
    's1.5': '1.5 organisation of the report',
    's2.1': '2.1 the existing system', 's2.2': '2.2 limitations of the existing system',
    's2.3': '2.3 the proposed system', 's2.4': '2.4 functional requirements',
    's2.5': '2.5 non-functional requirements', 's2.6': '2.6 feasibility study',
    's2.7': '2.7 software and hardware requirements',
    's3.1': '3.1 system architecture', 's3.2': '3.2 module design', 's3.3': '3.3 data model',
    's3.4': '3.4 claim lifecycle', 's3.5': '3.5 rest api design', 's3.6': '3.6 user-interface design',
    's4.1': '4.1 project structure', 's4.2': '4.2 server bootstrap and middleware',
    's4.3': '4.3 authentication and authorisation', 's4.4': '4.4 reporting a lost or found item',
    's4.5': '4.5 search, filtering and pagination', 's4.6': '4.6 claim management',
    's4.7': '4.7 custom feature: duplicate-item alerts', 's4.8': '4.8 front-end implementation',
    's5.1': '5.1 collections and schema definition', 's5.2': '5.2 indexes and query performance',
    's5.3': '5.3 relationships and denormalisation', 's5.4': '5.4 sample data',
    's6.1': '6.1 home page and search', 's6.2': '6.2 registration and login',
    's6.3': '6.3 student dashboard', 's6.4': '6.4 reporting an item and duplicate alerts',
    's6.5': '6.5 item detail and claims', 's6.6': '6.6 administrator dashboard',
    's6.7': '6.7 responsive behaviour',
    's7.1': '7.1 testing strategy', 's7.2': '7.2 validation and unit testing',
    's7.3': '7.3 api testing with postman', 's7.4': '7.4 automated newman run',
    's7.5': '7.5 security testing', 's7.6': '7.6 responsive and browser testing',
    's8.1': '8.1 deployment architecture', 's8.2': '8.2 database provisioning',
    's8.3': '8.3 deploying the application', 's8.4': '8.4 environment configuration',
    's8.5': '8.5 post-deployment verification',
    's9.1': '9.1 achievement of objectives', 's9.2': '9.2 performance observations',
    's9.3': '9.3 limitations',
    's10.1': '10.1 conclusion', 's10.2': '10.2 future enhancements',

    'fig3.1': 'figure 3.1:', 'fig3.2': 'figure 3.2:', 'fig3.3': 'figure 3.3:',
    'fig6.1': 'figure 6.1:', 'fig6.2': 'figure 6.2:', 'fig6.3': 'figure 6.3:',
    'fig6.4': 'figure 6.4:', 'fig6.5': 'figure 6.5:', 'fig6.6': 'figure 6.6:',
    'fig6.7': 'figure 6.7:', 'fig6.8': 'figure 6.8:', 'fig6.9': 'figure 6.9:',
    'fig6.10': 'figure 6.10:', 'fig6.11': 'figure 6.11:', 'fig6.12': 'figure 6.12:',
    'fig6.13': 'figure 6.13:', 'fig7.1': 'figure 7.1:',

    'tab2.1': 'table 2.1:', 'tab2.2': 'table 2.2:', 'tab2.3': 'table 2.3:',
    'tab3.1': 'table 3.1:', 'tab3.2': 'table 3.2:',
    'tab5.1': 'table 5.1:', 'tab5.2': 'table 5.2:', 'tab5.3': 'table 5.3:', 'tab5.4': 'table 5.4:',
    'tab7.1': 'table 7.1:', 'tab7.2': 'table 7.2:', 'tab7.3': 'table 7.3:', 'tab7.4': 'table 7.4:',
    'tab8.1': 'table 8.1:', 'tab9.1': 'table 9.1:',
}

result, missing = {}, []

def find_upper(needle, start=0):
    """Headings are upper case; TOC entries and running text are title case."""
    for i in range(start, len(raw)):
        if needle.upper() in raw[i]:
            return i
    return None


for key, needle in front_keys.items():
    idx = find_upper(needle)
    if idx is None or idx >= body_start:
        missing.append(key)
        continue
    result[key] = idx  # cover page has no number -> printed = index

for key, needle in body_upper_keys.items():
    idx = find_upper(needle, body_start)
    if idx is None:
        missing.append(key)
        continue
    result[key] = idx - body_start + 1

for key, needle in body_keys.items():
    idx = find(needle, body_start)
    if idx is None:
        missing.append(key)
        continue
    result[key] = idx - body_start + 1

json.dump(result, open(OUT, 'w'), indent=2, sort_keys=True)
print(f'pages in PDF: {len(pages)}  |  body starts at PDF page {body_start + 1}')
print(f'keys measured: {len(result)}  |  missing: {missing if missing else "none"}')
