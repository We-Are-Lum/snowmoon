#!/bin/zsh
# DRAFT. Runs design pass 2 end to end (coding agent, 2026-12-02): designs g1, g2; frames from the g1 designs, then from the g2 designs.
cd /Users/nathan/snowmoon-ep1-storyboard || exit 1
P=adaptations/episode-1/design-pass-2
M="npx tsx --env-file=/Users/nathan/snowmoon/.env.local adaptations/episode-1/cold-open-v3/storyboard/make.ts --pass=$P"
picks() { python3 -c "
import json;p=json.load(open('$P/plan.json'))
json.dump({'about':'DRAFT. Which take of each design the frames use in this run (coding agent): g1 frames from g1 designs, g2 frames from g2 designs, so the team can compare two directions. Not the owner\'s picks.','picks':{j['id']:'$1' for j in p['jobs'] if j['round']==1}},open('$P/picks.json','w'),indent=1)"; }
eval "$M --round=1 --tag=g1 --go"
eval "$M --round=1 --tag=g2 --go"
picks g1; eval "$M --round=2 --tag=g1 --go"
picks g2; eval "$M --round=2 --tag=g2 --go"
echo ALL-DONE
