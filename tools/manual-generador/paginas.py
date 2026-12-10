import sys, json, glob, os, subprocess, re
D = sys.argv[1]; check = len(sys.argv) > 2
for pdf in sorted(glob.glob(D + '/*.pdf')):
    n = os.path.basename(pdf)[:-4]
    chs = json.load(open(f'{D}/{n}.chapters.json'))
    npg = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout).group(1))
    pages = [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), '-layout', pdf, '-'], capture_output=True, text=True).stdout for i in range(1, npg + 1)]
    out = {}
    for num, t in chs:
        pat = re.compile(r'^\s*ANEXO' if num == '▸' else r'^\s*' + r'\s?'.join(num) + r'\s?·', re.M | re.I)
        for i in range(2, npg):  # después de portada y de cómo usar
            if pat.search(pages[i][:1200]):
                out[num] = i + 1
                break
    json.dump(out, open(f'{D}/pgs/pages_{n}.json', 'w'))
    if check:
        print(n, 'páginas:', npg, 'capítulos sin página:', [c for c, _ in chs if c not in out])
        print('  caracteres por página:', [len(p.strip()) for p in pages])
