# fps_by_state.py : reads tools/events.sh output on stdin, prints mean fps per game state for each city (told apart by object count)
import re,sys,collections
rows=collections.defaultdict(list); state='start'; slow=collections.defaultdict(float)
for l in sys.stdin:
    if '[Preview 1]' not in l: continue
    m=re.search(r'fps ([\d.]+) slowest (\d+) ms objects (\d+)',l)
    if m:
        f,s,o=float(m[1]),int(m[2]),m[3]
        if s>300: rows[(o,'start-up ms')].append(s); continue
        rows[(o,state)].append(f); slow[o]=max(slow[o],s)
    elif 'storm' in l or 'level-started stage=lesson' in l: state='blackout'
    elif 'recording-started' in l: state='recording'
    elif 'echoes=2' in l and 'saved' in l: state='three hands'
    elif 'restored' in l: state='restored'
    elif 'level-started' in l: state='puzzle'
for k in sorted(rows): v=rows[k]; print(k[0],'objects',f'{k[1]:12}',f'mean {sum(v)/len(v):.1f}',f'n={len(v)}')
print('slowest frame',dict(slow))
